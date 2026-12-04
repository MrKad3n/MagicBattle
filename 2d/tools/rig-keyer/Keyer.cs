using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Text;

/* Chroma-keys a sheet painted on a flat green background (#00FF00), finds each separate
   painted piece (connected blob) and packs the pieces. Nothing is cut: each output cell is
   one whole blob the model painted.

   Run(src, outPng, scale, minArea, pad)  parts strip for the rig (one row, left to right)
   Icons(srcs, outPng, cell, minArea)     uniform icon atlas, 8 per row, each piece fitted in a cell
   Pieces come in reading order: rows (grouped by height), then left to right. */
public static class Keyer {
	// the key ramp: a pixel whose green beats red/blue by <= KeyLo stays opaque, by >= KeyHi vanishes (glowing art needs a tighter ramp)
	public static int KeyLo = 25, KeyHi = 70;
	static List<Bitmap> Extract(string src, int minArea, List<int[]> boxesOut, int mergeGap) {
		var bmp = new Bitmap(src);
		int W = bmp.Width, H = bmp.Height;
		var full = new Bitmap(W, H, PixelFormat.Format32bppArgb);
		using (var g = Graphics.FromImage(full)) g.DrawImage(bmp, 0, 0, W, H);
		bmp.Dispose();
		var bd = full.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
		var px = new byte[W * H * 4];
		Marshal.Copy(bd.Scan0, px, 0, px.Length);
		full.UnlockBits(bd); full.Dispose();
		// key + despill
		for (int i = 0; i < W * H; i++) {
			int b = px[i*4], gg = px[i*4+1], r = px[i*4+2];
			int mx = Math.Max(r, b);
			int dom = gg - mx;
			int a;
			if (dom >= KeyHi) a = 0; else if (dom <= KeyLo) a = 255; else a = (int)(255 * (KeyHi - dom) / (double)(KeyHi - KeyLo));
			if (gg > mx + 6) gg = mx + 6;   // despill the green fringe
			px[i*4+1] = (byte)gg; px[i*4+3] = (byte)a;
			if (a == 0) { px[i*4] = 0; px[i*4+1] = 0; px[i*4+2] = 0; }
		}
		// connected blobs over any visible pixel (8-neighbour)
		var lab = new int[W * H];
		var boxes = new List<int[]>();   // x0,y0,x1,y1,area,label
		var q = new int[W * H];
		int n = 0;
		for (int s = 0; s < W * H; s++) {
			if (lab[s] != 0 || px[s*4+3] < 40) continue;
			n++; int h = 0, t = 0; q[t++] = s; lab[s] = n;
			int x0 = W, y0 = H, x1 = 0, y1 = 0, area = 0;
			while (h < t) {
				int p = q[h++]; int x = p % W, y = p / W; area++;
				if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
				for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
					int nx = x + dx, ny = y + dy;
					if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
					int np = ny * W + nx;
					if (lab[np] != 0 || px[np*4+3] < 40) continue;
					lab[np] = n; q[t++] = np;
				}
			}
			boxes.Add(new int[] { x0, y0, x1, y1, area, n });
		}
		// soft edge pixels (alpha < 40) join the nearest labelled neighbour within 3 px
		for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
			int p = y * W + x; if (lab[p] != 0 || px[p*4+3] == 0) continue;
			int best = 0;
			for (int r = 1; r <= 3 && best == 0; r++)
				for (int dy = -r; dy <= r && best == 0; dy++) for (int dx = -r; dx <= r; dx++) {
					int nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
					int l = lab[ny * W + nx]; if (l > 0) { best = l; break; }
				}
			lab[p] = best == 0 ? -1 : -best;   // negative = soft edge of blob |l|
		}
		// group blobs closer than mergeGap px (a pair of boots, a sword's sparks) into one piece
		var cand = boxes.FindAll(bx => bx[4] >= (mergeGap > 0 ? 150 : minArea));
		var parent = new int[cand.Count];
		for (int i = 0; i < parent.Length; i++) parent[i] = i;
		Func<int, int> root = null; root = i => parent[i] == i ? i : (parent[i] = root(parent[i]));
		if (mergeGap > 0) {
			// real distance, not boxes (long diagonal weapons have overlapping boxes): 8 px grid cells, dilated by the gap
			const int CS = 8; int GW = W / CS + 1, rr = Math.Max(1, mergeGap / CS);
			var idx = new Dictionary<int, int>();
			for (int i = 0; i < cand.Count; i++) idx[cand[i][5]] = i;
			var cellsOf = new List<HashSet<int>>();
			for (int i = 0; i < cand.Count; i++) cellsOf.Add(new HashSet<int>());
			for (int p = 0; p < W * H; p++) { int l = lab[p]; if (l <= 0) continue; int ci; if (!idx.TryGetValue(l, out ci)) continue; cellsOf[ci].Add((p / W / CS) * GW + (p % W) / CS); }
			for (int i = 0; i < cand.Count; i++) {
				var dil = new HashSet<int>();
				foreach (int c in cellsOf[i]) { int cy = c / GW, cx = c % GW; for (int dy = -rr; dy <= rr; dy++) for (int dx = -rr; dx <= rr; dx++) dil.Add((cy + dy) * GW + cx + dx); }
				for (int j = i + 1; j < cand.Count; j++) {
					if (root(i) == root(j)) continue;
					foreach (int c in cellsOf[j]) if (dil.Contains(c)) { parent[root(i)] = root(j); break; }
				}
			}
		}
		var groups = new Dictionary<int, int[]>();
		var members = new Dictionary<int, HashSet<int>>();
		for (int i = 0; i < cand.Count; i++) {
			int r = root(i); var b = cand[i];
			if (!groups.ContainsKey(r)) { groups[r] = new int[] { b[0], b[1], b[2], b[3], 0, r }; members[r] = new HashSet<int>(); }
			var gp = groups[r];
			gp[0] = Math.Min(gp[0], b[0]); gp[1] = Math.Min(gp[1], b[1]); gp[2] = Math.Max(gp[2], b[2]); gp[3] = Math.Max(gp[3], b[3]); gp[4] += b[4];
			members[r].Add(b[5]);
		}
		var parts = new List<int[]>();
		foreach (var kv in groups) if (kv.Value[4] >= minArea) parts.Add(kv.Value);
		// reading order: a new row starts when a piece's centre is well below the row's first centre
		parts.Sort((a, b) => (a[1] + a[3]) - (b[1] + b[3]));
		var rows = new List<List<int[]>>();
		foreach (var bx in parts) {
			int cy = (bx[1] + bx[3]) / 2;
			var last = rows.Count > 0 ? rows[rows.Count - 1] : null;
			if (last == null || cy - (last[0][1] + last[0][3]) / 2 > H / 5) { last = new List<int[]>(); rows.Add(last); }
			last.Add(bx);
		}
		parts = new List<int[]>();
		foreach (var row in rows) { row.Sort((a, b) => a[0] - b[0]); parts.AddRange(row); }
		var cells = new List<Bitmap>();
		foreach (var bx in parts) {
			int x0 = Math.Max(0, bx[0] - 2), y0 = Math.Max(0, bx[1] - 2), x1 = Math.Min(W - 1, bx[2] + 2), y1 = Math.Min(H - 1, bx[3] + 2);
			int cw = x1 - x0 + 1, ch = y1 - y0 + 1;
			var c = new Bitmap(cw, ch, PixelFormat.Format32bppArgb);
			var cd = c.LockBits(new Rectangle(0, 0, cw, ch), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
			var cp = new byte[cw * ch * 4];
			for (int y = 0; y < ch; y++) for (int x = 0; x < cw; x++) {
				int p = (y + y0) * W + (x + x0); int l = lab[p];
				if (l == 0 || !members[bx[5]].Contains(Math.Abs(l))) continue;
				int o = (y * cw + x) * 4;
				cp[o] = px[p*4]; cp[o+1] = px[p*4+1]; cp[o+2] = px[p*4+2]; cp[o+3] = px[p*4+3];
			}
			Marshal.Copy(cp, 0, cd.Scan0, cp.Length); c.UnlockBits(cd);
			cells.Add(c);
			if (boxesOut != null) boxesOut.Add(bx);
		}
		return cells;
	}

	static Bitmap Scaled(Bitmap c, int sw, int sh) {
		var sc = new Bitmap(sw, sh, PixelFormat.Format32bppArgb);
		using (var g = Graphics.FromImage(sc)) {
			g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
			g.CompositingMode = CompositingMode.SourceCopy;
			using (var ia = new ImageAttributes()) { ia.SetWrapMode(WrapMode.TileFlipXY); g.DrawImage(c, new Rectangle(0, 0, sw, sh), 0, 0, c.Width, c.Height, GraphicsUnit.Pixel, ia); }
		}
		return sc;
	}

	public static string Run(string src, string outPng, double scale, int minArea, int pad) {
		var boxes = new List<int[]>();
		var raw = Extract(src, minArea, boxes, 0);
		var cells = new List<Bitmap>();
		foreach (var c in raw) { cells.Add(Scaled(c, Math.Max(1, (int)Math.Round(c.Width * scale)), Math.Max(1, (int)Math.Round(c.Height * scale)))); c.Dispose(); }
		int tw = pad, th = 0;
		foreach (var c in cells) { tw += c.Width + pad; th = Math.Max(th, c.Height); }
		th += pad * 2;
		var strip = new Bitmap(tw, th, PixelFormat.Format32bppArgb);
		var sb = new StringBuilder("[");
		using (var g = Graphics.FromImage(strip)) {
			g.Clear(Color.Transparent);
			int x = pad;
			for (int i = 0; i < cells.Count; i++) {
				var c = cells[i];
				g.DrawImageUnscaled(c, x, pad);
				var bx = boxes[i];
				sb.AppendFormat("{0}{{\"sx\":{1},\"sy\":{2},\"sw\":{3},\"sh\":{4},\"src\":[{5},{6},{7},{8}]}}", i > 0 ? "," : "", x, pad, c.Width, c.Height, bx[0], bx[1], bx[2], bx[3]);
				x += c.Width + pad;
			}
		}
		sb.Append("]");
		strip.Save(outPng, ImageFormat.Png);
		return "size " + tw + "x" + th + " parts " + cells.Count + " " + sb.ToString();
	}

	/* every piece of every sheet, in order, fitted (aspect kept) into a cell×cell square with a small margin */
	public static string Icons(string[] srcs, string outPng, int cell, int minArea, int mergeGap) { return Icons(srcs, outPng, cell, minArea, mergeGap, null); }
	/* pickLast: comma-separated piece numbers (0-based, reading order) to keep from the LAST sheet only (a sheet that drew spares) */
	public static string Icons(string[] srcs, string outPng, int cell, int minArea, int mergeGap, string pickLast) {
		var all = new List<Bitmap>();
		var counts = new StringBuilder();
		for (int si = 0; si < srcs.Length; si++) {
			var got = Extract(srcs[si], minArea, null, mergeGap); counts.Append(got.Count + " ");
			if (si == srcs.Length - 1 && !string.IsNullOrEmpty(pickLast)) {
				var keep = new List<Bitmap>(); foreach (var n in pickLast.Split(',')) { int k = int.Parse(n.Trim()); if (k >= 0 && k < got.Count) keep.Add(got[k]); }
				for (int k = 0; k < got.Count; k++) if (!keep.Contains(got[k])) got[k].Dispose();
				got = keep;
			}
			all.AddRange(got);
		}
		int cols = 8, rows = (all.Count + cols - 1) / cols;
		var atlas = new Bitmap(cols * cell, Math.Max(1, rows) * cell, PixelFormat.Format32bppArgb);
		int m = Math.Max(2, cell / 16), inner = cell - m * 2;
		using (var g = Graphics.FromImage(atlas)) {
			g.Clear(Color.Transparent);
			for (int i = 0; i < all.Count; i++) {
				var c = all[i];
				double k = Math.Min((double)inner / c.Width, (double)inner / c.Height);
				int sw = Math.Max(1, (int)Math.Round(c.Width * k)), sh = Math.Max(1, (int)Math.Round(c.Height * k));
				var sc = Scaled(c, sw, sh);
				g.DrawImageUnscaled(sc, (i % cols) * cell + (cell - sw) / 2, (i / cols) * cell + (cell - sh) / 2);
				sc.Dispose(); c.Dispose();
			}
		}
		atlas.Save(outPng, ImageFormat.Png);
		return "icons " + all.Count + " per sheet " + counts.ToString().Trim();
	}
}
