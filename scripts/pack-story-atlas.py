"""Normalize the generated 4x4 transparent sheets to 256px cels, fixed shared scale and foot baseline."""
import sys
from PIL import Image
import numpy as np
from scipy.ndimage import label, binary_dilation
source,target=sys.argv[1:3]
im=Image.open(source).convert('RGBA')
atlas=Image.new('RGBA',(1024,1024))
cells=[]
for i in range(16):
    x,y=i%4,i//4
    cell=im.crop((round(x*im.width/4),round(y*im.height/4),round((x+1)*im.width/4),round((y+1)*im.height/4)))
    arr=np.array(cell)
    labels,n=label(arr[:,:,3]>125)
    sizes=np.bincount(labels.ravel());sizes[0]=0
    if not n or sizes.max()<1000:raise ValueError(f'empty sprite {i}')
    main=labels==sizes.argmax()
    yy,xx=np.where(main); l,t,r,b=xx.min(),yy.min(),xx.max()+1,yy.max()+1
    # Keep the antialiased outline but remove unrelated islands and stray almost transparent pixels.
    halo=binary_dilation(main,iterations=1)
    arr[:,:,3]=np.where(halo,np.clip((arr[:,:,3].astype(np.float32)-40)*255/215,0,255).astype(np.uint8),0)
    arr[arr[:,:,3]==0,:3]=0
    # Use median upright height for one common scale, never stretch individual poses.
    foot=xx[yy>=b-(b-t)*.20]
    anchor=(float(foot.min())+float(foot.max()))/2 if i!=15 else (l+r)/2
    cells.append((Image.fromarray(arr),int(l),int(t),int(r),int(b),anchor))
scale=min(224/np.median([b-t for _,l,t,r,b,_ in cells[:14]]),.84)
for i,(cell,l,t,r,b,anchor) in enumerate(cells):
    crop=cell.crop((max(0,l-3),max(0,t-3),min(cell.width,r+3),min(cell.height,b+3)))
    left=max(0,l-3); top=max(0,t-3)
    factor=min(scale,246/crop.width,240/crop.height)
    crop=crop.resize((round(crop.width*factor),round(crop.height*factor)),Image.Resampling.LANCZOS)
    dest_x=max(2,min(254-crop.width,round(128-(anchor-left)*factor)))
    dest_y=round(244-(b-top)*factor)
    atlas.alpha_composite(crop,((i%4)*256+dest_x,(i//4)*256+dest_y))
atlas.save(target,'WEBP',quality=88,method=6)
print(target,atlas.size)
