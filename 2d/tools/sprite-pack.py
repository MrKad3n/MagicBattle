"""
sprite-pack.py — turn a raw AI sprite sheet (chroma green background) into a game-ready even grid.

  python tools/sprite-pack.py RAW OUT [--rows 6] [--cols 8] [--even] [--fly] [--fix r,c=r2,c2 ...] [--check] [--preview P]

AI models rarely give exactly N frames per row, so frames are found, not assumed (see AIImageGen.MD):
  1. key out the #00FF00 background (despill on edges) to transparency
  2. split into the given number of rows (bands), then find each frame in a band by the empty gaps
     between sprites (small debris — sparks, ash — is merged into the nearest frame)
  3. resample every row to `cols` evenly spaced frames, so a 10- or 11-frame row still flows
  4. report frames cut by the image edge or jumping in size against their row
  5. re-place every frame at ONE scale for the whole sheet in an even cols × rows grid:
     ground creatures on a shared baseline, flyers keep their bob inside the cell
  6. --fix 3,5=3,4 replaces output frame (row 3, col 5) with (row 3, col 4) — one bad frame (0-based)
"""
import argparse
from PIL import Image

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

def key_green_strict(im):
	"""for green characters (leaves, moss): only the bright #00FF00 background goes, and only pixels touching it are despilled"""
	im = im.convert('RGBA')
	px = im.load()
	W, H = im.size
	bg = [[False] * W for _ in range(H)]
	for y in range(H):
		for x in range(W):
			r, g, b, a = px[x, y]
			if g > 185 and r < 110 and b < 110 and g > r + 95 and g > b + 95: bg[y][x] = True
	for y in range(H):
		for x in range(W):
			if bg[y][x]: px[x, y] = (0, 0, 0, 0); continue
			if (x and bg[y][x - 1]) or (x < W - 1 and bg[y][x + 1]) or (y and bg[y - 1][x]) or (y < H - 1 and bg[y + 1][x]):
				r, g, b, a = px[x, y]
				m = max(r, b)
				if g > m + 20: px[x, y] = (r, (g + m) // 2, b, int(a * 0.55))
	return im

def col_profile(band):
	A = band.getchannel('A').point(lambda v: 255 if v > 40 else 0)
	W, H = A.size
	data = A.load()
	return [sum(1 for y in range(H) if data[x, y]) for x in range(W)]

def segments(prof, gap=5, minw=56):
	segs, x, W = [], 0, len(prof)
	while x < W:
		if prof[x] == 0: x += 1; continue
		s = x; z = 0
		while x < W and z < gap:
			z = z + 1 if prof[x] == 0 else 0
			x += 1
		segs.append([s, x - z])
	# merge debris (narrow pieces) into the nearest neighbour
	changed = True
	while changed and len(segs) > 1:
		changed = False
		for i, (a, b) in enumerate(segs):
			if b - a < minw:
				j = i - 1 if i > 0 and (i == len(segs) - 1 or a - segs[i - 1][1] <= segs[i + 1][0] - b) else i + 1
				segs[j] = [min(segs[j][0], a), max(segs[j][1], b)]
				segs.pop(i); changed = True; break
	return segs

def main():
	ap = argparse.ArgumentParser()
	ap.add_argument('raw'); ap.add_argument('out')
	ap.add_argument('--cols', type=int, default=8); ap.add_argument('--rows', type=int, default=6)
	ap.add_argument('--fly', action='store_true')
	ap.add_argument('--fix', nargs='*', default=[])
	ap.add_argument('--check', action='store_true')
	ap.add_argument('--size', default='1376x768')
	ap.add_argument('--gap', type=int, default=5)
	ap.add_argument('--minw', type=int, default=56, help='pieces narrower than this are debris merged into a neighbour (lower it for small creatures)')
	ap.add_argument('--scale', type=float, default=0, help='force the scale: use the base tier scale so every tier matches')
	ap.add_argument('--clip', action='store_true', help='frames much wider than the rest (a long thrust) keep the sheet scale and the body position; what overflows the cell (the weapon tip) is cropped with a short fade')
	ap.add_argument('--strict', action='store_true', help='green characters: key only the bright #00FF00 background')
	ap.add_argument('--gridlines', action='store_true', help='the model drew cell borders: blank a thin line at every even split (both axes) before keying')
	ap.add_argument('--even', action='store_true', help='the raw sheet already has exactly `cols` frames per row: cut columns at the emptiest line near each even split (for sprites that almost touch: a thrown glob, a long punch)')
	a = ap.parse_args()

	raw = Image.open(a.raw).convert('RGB')
	if a.gridlines:
		from PIL import ImageDraw
		d = ImageDraw.Draw(raw); RW, RH = raw.size
		for c in range(a.cols + 1): x = round(c * RW / a.cols); d.rectangle((x - 4, 0, x + 4, RH), fill=(0, 255, 0))
		for r in range(a.rows + 1): y = round(r * RH / a.rows); d.rectangle((0, y - 4, RW, y + 4), fill=(0, 255, 0))
	src = key_green_strict(raw) if a.strict else key_green(raw)
	W, H = src.size
	bh = H / a.rows
	# row bands: cut in the empty horizontal gap nearest each even split, so no sprite is sliced
	A = src.getchannel('A').point(lambda v: 255 if v > 40 else 0).load()
	rowfill = [sum(1 for x in range(W) if A[x, y]) for y in range(H)]
	cuts = [0]
	for r in range(1, a.rows):
		# the emptiest line near the even split (a stray spark or horn tip must not decide it)
		y0 = round(r * bh); win = round(bh * 0.3)
		best = min(range(max(1, y0 - win), min(H - 1, y0 + win)), key=lambda y: (rowfill[y], abs(y - y0)))
		cuts.append(best)
	cuts.append(H)
	rows, problems = [], []
	for r in range(a.rows):
		band = src.crop((0, cuts[r], W, cuts[r + 1]))
		prof = col_profile(band)
		if a.even:
			cw = W / a.cols; win = round(cw * 0.25)
			xs = [0] + [min(range(round(c * cw) - win, round(c * cw) + win), key=lambda x: (prof[x], abs(x - round(c * cw)))) for c in range(1, a.cols)] + [W]
			segs = [[xs[c], xs[c + 1]] for c in range(a.cols)]
		else:
			segs = segments(prof, gap=a.gap, minw=a.minw)
		frames = []
		for s0, s1 in segs:
			piece = band.crop((s0, 0, s1, band.size[1]))
			bb = piece.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
			if not bb: continue
			frames.append((piece.crop(bb), bb[1], bb[3], s0 + bb[0]))
			if a.even and 0 < s0 and prof[s0]: problems.append(f'row {r}: frame at x={s0} is cut by a column split')
			if bb[1] <= 1 or bb[3] >= band.size[1] - 1: problems.append(f'row {r}: a frame touches the row edge (cut off?) at x={s0}')
		n = len(frames)
		print(f'row {r}: {n} frames found')
		if n == 0: problems.append(f'row {r}: no frames'); rows.append([]); continue
		if r == a.rows - 1:
			# death: keep the order, pad with empty frames so it ends on nothing
			pick = [frames[round(i * (n - 1) / (a.cols - 1))] for i in range(a.cols)] if n >= a.cols else frames + [None] * (a.cols - n)
		else:
			pick = [frames[round(i * (n - 1) / (a.cols - 1))] for i in range(a.cols)] if n >= a.cols else [frames[i * n // a.cols] for i in range(a.cols)]      # a short row holds frames evenly (keeps the order of a one-shot attack)
			if n < a.cols: problems.append(f'row {r}: only {n} frames (held to fill {a.cols})')
		rows.append(pick)
	# size jumps (not the death row)
	for r, pick in enumerate(rows[:-1]):
		hs = sorted(f[0].size[1] for f in pick if f)
		if not hs: continue
		med = hs[len(hs) // 2]
		for c, f in enumerate(pick):
			if f and abs(f[0].size[1] - med) > med * 0.3: problems.append(f'r{r} c{c}: height {f[0].size[1]} vs row median {med}')
	print('PROBLEMS' if problems else 'OK', len(problems))
	for p in problems: print('  ', p)
	if a.check: return

	for f in a.fix:
		dst, sf = f.split('=')
		dr, dc = map(int, dst.split(',')); sr, sc = map(int, sf.split(','))
		rows[dr][dc] = rows[sr][sc]

	OW, OH = map(int, a.size.split('x'))
	ocw, och = OW // a.cols, OH // a.rows
	margin = max(3, ocw // 28)
	allf = [f for row in rows[:-1] for f in row if f] or [f for row in rows for f in row if f]      # death debris never sets the scale
	ws = sorted(f[0].size[0] for f in allf)
	maxw = ws[int(len(ws) * 0.9)] if a.clip else ws[-1]      # --clip: the widest 10% do not set the scale
	maxh = max(f[0].size[1] for f in allf)
	s = a.scale or min((ocw - margin * 2) / maxw, (och - margin * 2) / maxh, och / bh)
	out = Image.new('RGBA', (OW, OH), (0, 0, 0, 0))
	for r, pick in enumerate(rows):
		for c, f in enumerate(pick):
			if not f: continue
			spr, top, bot, _ = f
			wide = a.clip and spr.size[0] * s > ocw - 2 * margin
			k = min(s, (och - 2) / spr.size[1]) if wide else min(s, (ocw - 2) / spr.size[0], (och - 2) / spr.size[1])      # a stray oversized frame is fitted on its own
			spr = spr.resize((max(1, round(spr.size[0] * k)), max(1, round(spr.size[1] * k))), Image.LANCZOS)
			x = round((ocw - spr.size[0]) / 2)
			if wide:
				# keep the body where the row's other frames have it (facing right: the body is on the left), crop the overflow
				norm = [g[0].size[0] * s for g in pick if g and g[0].size[0] * s <= ocw - 2 * margin]
				x = round((ocw - (sorted(norm)[len(norm) // 2] if norm else ocw * 0.6)) / 2)
				keep = ocw - x - 2
				spr = spr.crop((0, 0, keep, spr.size[1]))
				A = spr.getchannel('A'); px = A.load(); fade = min(14, keep // 6)
				for xx in range(keep - fade, keep):
					m = (keep - xx) / fade
					for yy in range(spr.size[1]): px[xx, yy] = int(px[xx, yy] * m)
				spr.putalpha(A)
			if a.fly: y = round(((top + bot) / 2) * s * (och / (bh * s)) - spr.size[1] / 2) if False else round(och / 2 + ((top + bot) / 2 - (cuts[r + 1] - cuts[r]) / 2) * s - spr.size[1] / 2)
			else: y = och - margin - spr.size[1]
			x = max(0, min(ocw - spr.size[0], x)); y = max(0, min(och - spr.size[1], y))
			out.alpha_composite(spr, (c * ocw + x, r * och + y))
	out.save(a.out)
	print('saved', a.out, out.size, 'scale', round(s, 3))

if __name__ == '__main__':
	main()
