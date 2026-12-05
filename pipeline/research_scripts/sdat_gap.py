import pandas as pd, numpy as np, sys
df=pd.read_csv(sys.argv[1], low_memory=False)
df=df.rename(columns={c:c.split(' (')[0] for c in df.columns})
num=lambda c: pd.to_numeric(df[c],errors='coerce')
df['phase']=num('CURRENT ASSESSMENT YEAR: Total Phase-In Value'); df['prior']=num('PRIOR ASSESSMENT YEAR: Total Assessment')
df['td']=pd.to_datetime(df['SALES SEGMENT 1: Transfer Date'].astype(str),format='%Y.%m.%d',errors='coerce')
res=df[df['Land Use Code'].isin(['Residential (R)','Town House (TH)','Residential Condominium (U)'])&(df['RECORD KEY: Owner Occupancy Code']=='H')].copy()
res['hq']=res['Homestead Qualification Code'].fillna('blank')
res['yr']=res.td.dt.year
print('H residential',len(res))
print(pd.crosstab(res.yr.clip(lower=2000).fillna(0), res.hq=='blank', normalize='index').tail(12).round(3))
print(pd.crosstab(pd.cut(res.yr,[0,1999,2009,2019,2023,2024,2025,2027]), res.hq=='blank'))
res['excess']=(res.phase-1.03*res.prior).clip(lower=0)
res['credit1y']=res.excess*0.0100
b=res[res.hq=='blank']; a=res[res.hq=='A']
old=b[b.td<'2024-01-01']
for nm,s in [('blank all',b),('blank bought<2024',old),('approved A',a)]:
    print(nm, len(s), 'share with any excess', round((s.excess>0).mean(),3), 'mean 1y county credit $', round(s.credit1y.mean(),0), 'sum $', round(s.credit1y.sum(),0))
print(old.groupby('PREMISE ADDRESS: Zip Code').size().sort_values(ascending=False).head(10))
z=res.groupby('PREMISE ADDRESS: Zip Code').apply(lambda s: pd.Series({'n':len(s),'blank_share':(s.hq=='blank').mean()}))
print(z[z.n>1000].sort_values('blank_share').round(3).to_string())
