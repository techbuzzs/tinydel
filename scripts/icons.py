"""Generate original app icons without third-party image assets."""
from pathlib import Path
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[1]/'public'
for size,name in [(192,'icon-192.png'),(512,'icon-512.png'),(512,'icon-maskable.png')]:
    image=Image.new('RGB',(size,size),'#314f45')
    d=ImageDraw.Draw(image)
    s=size/512
    def rect(box,fill):
        d.rounded_rectangle(tuple(int(v*s) for v in box),radius=int(6*s),fill=fill)
    rect((130,165,195,360),'#e7d7b3')
    rect((317,165,382,360),'#e7d7b3')
    rect((130,150,382,215),'#e7d7b3')
    rect((110,350,402,375),'#dcb98c')
    d.ellipse((int(335*s),int(85*s),int(390*s),int(140*s)),fill='#dc8559')
    image.save(root/name)
