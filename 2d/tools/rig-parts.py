"""
rig-parts.py — cut a raw AI "parts sheet" (separate body parts on chroma green) into named parts for a rig.

  python tools/rig-parts.py find RAW [--preview P]
        key the green, find every separate blob, print them (index, box) and save a numbered preview

  python tools/rig-parts.py pack OUT.png OUT.json  SPEC.json  [--scale 0.5]
        SPEC.json: { "tiers": { "base": ["rawA.jpg","rawB.jpg"], "alpha": [...] },
                     "parts": { "torso": {"sheet":0, "box":[x,y,w,h]}, ... } }
        Every tier is cut with the SAME boxes (tier sheets are edits of the base sheet, so parts stay in place) and
        packed into one atlas per tier: OUT.png → OUT-base.png, OUT-alpha.png ... OUT.json holds the atlas rects.

Parts are found by blobs, not by a grid: the model lays parts out loosely (see docs/deep-root-rig-sheet.md).
"""
import sys, json, os
from PIL import Image, ImageDraw

def key_green(im):
	im = im.convert('RGBA')
	px = im.load()
	W, H = im.size
	for y in range(H):
		for x in range(W):
			r, g, b, a = px[x, y]
			m = max(r, b)
			if g > 110 and g > m * 1.3 + 18:
				px[x, y] = (0, 0, 0, 0)
			elif g > m + 6:
				k = min(1.0, (g - m) / 110.0)
				px[x, y] = (r, m, b, int(a * (1 - 0.65 * k)))
	return im

def blobs(im, step=4, min_area=600, join=3):
	"""connected blobs of opaque pixels, found on a 1/step mask; blobs closer than `join` mask cells are one part"""
	W, H = im.size
	w, h = W // step, H // step
	a = im.getchannel('A').resize((w, h), Image.BILINEAR).load()
	solid = [[a[x, y] > 40 for x in range(w)] for y in range(h)]
	seen = [[False] * w for _ in range(h)]
	out = []
	for y0 in range(h):
		for x0 in range(w):
			if not solid[y0][x0] or seen[y0][x0]: continue
			stack = [(x0, y0)]; seen[y0][x0] = True
			x1 = x2 = x0; y1 = y2 = y0; n = 0
			while stack:
				x, y = stack.pop(); n += 1
				if x < x1: x1 = x
				if x > x2: x2 = x
				if y < y1: y1 = y
				if y > y2: y2 = y
				for dy in range(-join, join + 1):
					for dx in range(-join, join + 1):
						nx, ny = x + dx, y + dy
						if 0 <= nx < w and 0 <= ny < h and solid[ny][nx] and not seen[ny][nx]:
							seen[ny][nx] = True; stack.append((nx, ny))
			if n * step * step >= min_area:
				out.append([max(0, x1 * step - step), max(0, y1 * step - step), min(W, (x2 + 2) * step) - max(0, x1 * step - step), min(H, (y2 + 2) * step) - max(0, y1 * step - step), n * step * step])
	out.sort(key=lambda b: (round((b[1] + b[3] / 2) / (H / 4)), b[0]))
	return out

def isolate(crop, step=3, join=4):
	W, H = crop.size
	w, h = max(1, W // step), max(1, H // step)
	a = crop.getchannel('A').resize((w, h), Image.BILINEAR).load()
	lab = [[0] * w for _ in range(h)]
	best, best_n, cur = 0, 0, 0
	for y0 in range(h):
		for x0 in range(w):
			if a[x0, y0] <= 40 or lab[y0][x0]: continue
			cur += 1; n = 0; stack = [(x0, y0)]; lab[y0][x0] = cur
			while stack:
				x, y = stack.pop(); n += 1
				for dy in range(-join, join + 1):
					for dx in range(-join, join + 1):
						nx, ny = x + dx, y + dy
						if 0 <= nx < w and 0 <= ny < h and a[nx, ny] > 40 and not lab[ny][nx]:
							lab[ny][nx] = cur; stack.append((nx, ny))
			if n > best_n: best, best_n = cur, n
	keep = Image.new('L', (w, h), 0); kp = keep.load()
	for y in range(h):
		for x in range(w):
			if lab[y][x] == best: kp[x, y] = 255
	from PIL import ImageFilter, ImageChops
	keep = keep.filter(ImageFilter.MaxFilter(5)).resize((W, H), Image.BILINEAR)
	out = crop.copy(); out.putalpha(ImageChops.multiply(crop.getchannel('A'), keep.point(lambda v: 255 if v > 60 else 0)))
	return out

def cmd_find(raw, preview=None):
	im = key_green(Image.open(raw))
	bl = blobs(im)
	pv = Image.new('RGBA', im.size, (40, 44, 60, 255)); pv.alpha_composite(im)
	d = ImageDraw.Draw(pv)
	for i, b in enumerate(bl):
		print(i, b[:4], 'area', b[4])
		d.rectangle([b[0], b[1], b[0] + b[2], b[1] + b[3]], outline=(255, 255, 0, 255), width=4)
		d.text((b[0] + 8, b[1] + 8), str(i), fill=(255, 255, 255, 255))
	if preview:
		pv.convert('RGB').resize((1376, int(1376 * im.size[1] / im.size[0]))).save(preview, quality=88)

def cmd_pack(out_png, out_json, spec_path, scale=0.5):
	spec = json.load(open(spec_path))
	names = list(spec['parts'].keys())
	pad_src = spec.get('pad', 0)
	sizes = {}
	def box_of(n, W, H):
		bx = spec['parts'][n]['box']
		x0 = max(0, bx[0] - pad_src); y0 = max(0, bx[1] - pad_src)
		x1 = min(W, bx[0] + bx[2] + pad_src); y1 = min(H, bx[1] + bx[3] + pad_src)
		return [x0, y0, x1 - x0, y1 - y0]
	first = None
	for tier, raws in spec['tiers'].items():
		sheets = [key_green(Image.open(r)) for r in raws]
		if first is None:
			first = sheets
			# shelf-pack the (scaled) boxes once, tallest first; every tier uses the same layout
			rects = {}; pad, x, y, rowh, AW = 4, 4, 4, 0, spec.get('width', 2048)
			order = sorted(names, key=lambda n: -spec['parts'][n]['box'][3])
			for n in order:
				sh = sheets[spec['parts'][n]['sheet']]
				bx = box_of(n, *sh.size); sizes[n] = bx
				w, h = int(round(bx[2] * scale)), int(round(bx[3] * scale))
				fit = spec['parts'][n].get('fit')      # [w, h] in atlas pixels: the part is scaled to fit inside it (aspect kept)
				if fit:
					k = min(fit[0] / bx[2], fit[1] / bx[3]); w, h = max(1, int(round(bx[2] * k))), max(1, int(round(bx[3] * k)))
				if x + w + pad > AW: x = pad; y += rowh + pad; rowh = 0
				rects[n] = [x, y, w, h]
				x += w + pad; rowh = max(rowh, h)
			AH = y + rowh + pad
		atlas = Image.new('RGBA', (AW, AH), (0, 0, 0, 0))
		for n in names:
			p = spec['parts'][n]; bx = sizes[n]
			crop = sheets[p['sheet']].crop((bx[0], bx[1], bx[0] + bx[2], bx[1] + bx[3]))
			for c in p.get('clear', []):      # a neighbour that pokes into this box (sheet coordinates)
				crop.paste((0, 0, 0, 0), (c[0] - bx[0], c[1] - bx[1], c[0] - bx[0] + c[2], c[1] - bx[1] + c[3]))
			if p.get('isolate'):      # boxes that overlap a neighbour: keep only this box's biggest blob (and bits right beside it)
				crop = isolate(crop)
			crop = crop.resize((rects[n][2], rects[n][3]), Image.LANCZOS)
			atlas.alpha_composite(crop, (rects[n][0], rects[n][1]))
		base, ext = os.path.splitext(out_png)
		atlas.save(base + '-' + tier + ext, optimize=True)
		print('wrote', base + '-' + tier + ext, atlas.size)
	data = {'w': AW, 'h': AH, 'scale': scale, 'parts': rects}
	if out_json.endswith('.js'):
		open(out_json, 'w').write('/* generated by tools/rig-parts.py from ' + os.path.basename(spec_path) + ' - atlas rectangles [x, y, w, h] */' + chr(10) + 'window.' + spec.get('global', 'RIG_ATLAS') + ' = ' + json.dumps(data) + ';' + chr(10))
	else:
		json.dump(data, open(out_json, 'w'), indent=1)
	print('wrote', out_json)

if __name__ == '__main__':
	a = sys.argv[1:]
	if a and a[0] == 'find':
		pv = a[a.index('--preview') + 1] if '--preview' in a else None
		cmd_find(a[1], pv)
	elif a and a[0] == 'pack':
		sc = float(a[a.index('--scale') + 1]) if '--scale' in a else 0.5
		cmd_pack(a[1], a[2], a[3], sc)
	else:
		print(__doc__)
