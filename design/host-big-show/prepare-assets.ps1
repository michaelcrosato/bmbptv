# Technical alpha cleanup for Image Gen's opaque checkerboard exports.
# The original PNGs remain intact; neutral checkerboard components are cleared,
# including enclosed gaps. Warm cream components in the subtitle ribbon are retained.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class ShowAssetAlpha {
  public static void Prepare(string input, string output) {
    using(var original = new Bitmap(input))
    using(var bitmap = new Bitmap(original.Width, original.Height, PixelFormat.Format32bppArgb)) {
      using(var graphics = Graphics.FromImage(bitmap)) graphics.DrawImageUnscaled(original, 0, 0);
      int w = bitmap.Width, h = bitmap.Height;
      var area = new Rectangle(0,0,w,h);
      var data = bitmap.LockBits(area, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
      var pixels = new byte[data.Stride*h]; Marshal.Copy(data.Scan0,pixels,0,pixels.Length);
      var seen = new bool[w*h]; var queue = new int[w*h]; int first=0,last=0;
      Action<int> add = i => {
        if(seen[i]) return; seen[i]=true;
        int p=(i/w)*data.Stride+(i%w)*4;
        int lo=Math.Min(pixels[p],Math.Min(pixels[p+1],pixels[p+2]));
        int hi=Math.Max(pixels[p],Math.Max(pixels[p+1],pixels[p+2]));
        if(hi-lo<75 && lo>55) queue[last++]=i;
      };
      for(int seed=0;seed<w*h;seed++) {
        if(seen[seed]) continue;first=0;last=0;add(seed);long warmth=0,red=0;int minY=h;
        while(first<last){int i=queue[first++],x=i%w,y=i/w,p=y*data.Stride+x*4;warmth+=pixels[p+2]-pixels[p];red+=pixels[p+2];minY=Math.Min(minY,y);if(x>0)add(i-1);if(x+1<w)add(i+1);if(y>0)add(i-w);if(y+1<h)add(i+w);}
        bool cream=last>0 && warmth/last>8 && red/last>200 && minY>h*.65;
        if(!cream) for(int j=0;j<last;j++){int i=queue[j];pixels[(i/w)*data.Stride+(i%w)*4+3]=0;}
      }
      Marshal.Copy(pixels,0,data.Scan0,pixels.Length); bitmap.UnlockBits(data);
      bitmap.Save(output,ImageFormat.Png);
    }
  }
}
'@
foreach($assetName in @('menu-logo','splash-logo')) {
  [ShowAssetAlpha]::Prepare((Join-Path $PSScriptRoot ($assetName+'.png')),(Join-Path $PSScriptRoot ($assetName+'-cutout.png')))
}
