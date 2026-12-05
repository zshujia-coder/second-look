import pandas as pd, numpy as np, sys
exec(open('sdat_ratio.py').read().split('out={}')[0])
for yr in ['2024.01','2025.01']:
    y=int(yr[:4])
    for a,b in [(y-1,y),(y,y+1),(y+1,y+2)]:
        g=arm[(arm.asd==yr)&(arm.tdate>=f'{a}-01-01')&(arm.tdate<f'{b}-01-01')&(arm.price>=30000)&(arm.fcv>0)]
        if len(g)>100: print(yr,'sales in',a, stats(g))
