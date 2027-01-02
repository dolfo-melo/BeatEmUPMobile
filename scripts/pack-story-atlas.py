"""Pack the original transparent 4x4 sheets into 256px cels.

Identify entire silhouettes before assigning poses to rows. Generated sheets are
not perfectly gridded: a horizontal KO may begin left of its nominal cell.
Usage: python scripts/pack-story-atlas.py original.png output.webp
"""
import sys
from PIL import Image
import numpy as np
from scipy.ndimage import label, binary_dilation, find_objects

source,target=sys.argv[1:3]
im=Image.open(source).convert('RGBA')
arr=np.array(im)
labels,n=label(arr[:,:,3]>125)
sizes=np.bincount(labels.ravel())
objects=find_objects(labels)
parts=[]
for i,s in enumerate(objects,1):
    if s is None or sizes[i]<1000:
        continue
    t,b=s[0].start,s[0].stop
    l,r=s[1].start,s[1].stop
    parts.append((i,l,t,r,b))
if len(parts)!=16:
    raise ValueError(f'expected 16 intact silhouettes, found {len(parts)}; inspect source instead of cropping blindly')
# Sort by vertical center into four rows, then by horizontal center within each row.
parts.sort(key=lambda p:(p[2]+p[4])/2)
parts=[p for y in range(4) for p in sorted(parts[y*4:y*4+4],key=lambda p:(p[1]+p[3])/2)]
atlas=Image.new('RGBA',(1024,1024))
cells=[]
for i,(component,l,t,r,b) in enumerate(parts):
    left,top=max(0,l-3),max(0,t-3)
    right,bottom=min(im.width,r+3),min(im.height,b+3)
    crop=arr[top:bottom,left:right].copy()
    main=labels[top:bottom,left:right]==component
    yy,xx=np.where(main)
    halo=binary_dilation(main,iterations=1)
    crop[:,:,3]=np.where(halo,np.clip((crop[:,:,3].astype(np.float32)-40)*255/215,0,255).astype(np.uint8),0)
    crop[crop[:,:,3]==0,:3]=0
    foot=xx[yy>=b-top-(b-t)*.20]
    anchor=(float(foot.min())+float(foot.max()))/2 if i!=15 else (l+r)/2-left
    cells.append((Image.fromarray(crop),b-top,b-t,anchor))
# Common aspect-preserving scale; wider exceptional poses fit inside their cel.
scale=min(224/np.median([height for _,_,height,_ in cells[:14]]),.84)
for i,(crop,b,height,anchor) in enumerate(cells):
    factor=min(scale,244/crop.width,240/crop.height)
    crop=crop.resize((round(crop.width*factor),round(crop.height*factor)),Image.Resampling.LANCZOS)
    dest_x=max(6,min(250-crop.width,round(128-anchor*factor)))
    dest_y=round(244-b*factor)
    if dest_x<0 or dest_y<0 or dest_x+crop.width>256 or dest_y+crop.height>256:
        raise ValueError(f'pose {i} exceeds its packed cel')
    atlas.alpha_composite(crop,((i%4)*256+dest_x,(i//4)*256+dest_y))
atlas.save(target,'WEBP',quality=88,method=6)
print(target,atlas.size)
