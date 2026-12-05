import pandas as pd, numpy as np, sys
df=pd.read_csv(sys.argv[1], low_memory=False)
df=df.rename(columns={c:c.split(' (')[0] for c in df.columns})
num=lambda s: pd.to_numeric(s, errors='coerce')
df['price']=num(df['SALES SEGMENT 1: Consideration'])
df['tdate']=pd.to_datetime(df['SALES SEGMENT 1: Transfer Date'].astype(str), format='%Y.%m.%d', errors='coerce')
df['fcv']=num(df['CURRENT CYCLE DATA: Land Value'])+num(df['CURRENT CYCLE DATA: Improvements Value'])
df['asd']=df['CURRENT CYCLE DATA: Date Assessed'].astype(str)
res=df[df['Land Use Code'].isin(['Residential (R)','Town House (TH)','Residential Condominium (U)'])]
arm=res[res['SALES SEGMENT 1: How Conveyed Ind.'].str.startswith('Private arms-length transfer, Improved',na=False)]
def stats(g):
    r=g.fcv/g.price
    lo,hi=r.quantile([.01,.99]); g=g[(r>lo)&(r<hi)]; r=g.fcv/g.price  # trim
    med=r.median(); cod=100*(r-med).abs().mean()/med
    prd=r.mean()/(g.fcv.sum()/g.price.sum())
    # PRB (IAAO): regress (r-med)/med on log2((fcv/med + price)/2) proxy value
    val=0.5*g.fcv/med+0.5*g.price
    x=np.log(val)/np.log(2); y=(r-med)/med
    prb=np.polyfit(x,y,1)[0]
    dec=pd.qcut(g.price,10,labels=False)
    bydec=r.groupby(dec).median().round(3).tolist()
    return dict(n=len(g),median=round(med,3),COD=round(cod,1),PRD=round(prd,3),PRB=round(prb,3),dec=bydec)
out={}
for yr in ['2024.01','2025.01','2026.01']:
    y=int(yr[:4])
    g=arm[(arm.asd==yr)&(arm.tdate>=f'{y-1}-01-01')&(arm.tdate<f'{y}-01-01')&(arm.price>=30000)&(arm.fcv>0)]
    out[yr]=stats(g); print(yr, out[yr])
# all groups pooled
