using System;
using System.Drawing;
using System.Drawing.Imaging;

/* Debug view: one strip cell enlarged on a dark board with a labelled 10 px grid, to read joint pixels. */
public static class Grid {
	public static void Cell(string src, string dst, int sx, int sy, int sw, int sh, int zoom) {
		var img = new Bitmap(src);
		var o = new Bitmap(sw * zoom + 40, sh * zoom + 20, PixelFormat.Format32bppArgb);
		using (var g = Graphics.FromImage(o)) {
			g.Clear(Color.FromArgb(40, 44, 52));
			g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor;
			g.DrawImage(img, new Rectangle(40, 20, sw * zoom, sh * zoom), sx, sy, sw, sh, GraphicsUnit.Pixel);
			var pMinor = new Pen(Color.FromArgb(70, 255, 255, 255)); var pMajor = new Pen(Color.FromArgb(160, 255, 80, 80));
			var f = new Font("Arial", 9); var br = Brushes.White;
			for (int x = 0; x <= sw; x += 10) { g.DrawLine(x % 50 == 0 ? pMajor : pMinor, 40 + x * zoom, 20, 40 + x * zoom, 20 + sh * zoom); if (x % 50 == 0) g.DrawString(x.ToString(), f, br, 40 + x * zoom, 2); }
			for (int y = 0; y <= sh; y += 10) { g.DrawLine(y % 50 == 0 ? pMajor : pMinor, 40, 20 + y * zoom, 40 + sw * zoom, 20 + y * zoom); if (y % 50 == 0) g.DrawString(y.ToString(), f, br, 2, 20 + y * zoom - 6); }
		}
		o.Save(dst, ImageFormat.Png); img.Dispose(); o.Dispose();
	}
}
