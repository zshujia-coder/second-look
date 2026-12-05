import pandas as pd, numpy as np, sys
df=pd.read_csv(sys.argv[1], low_memory=False)
df=df.rename(columns={c:c.split(' (')[0] for c in df.columns})
num=lambda c: pd.to_numeric(df[c],errors='coerce')
df['phase']=num('CURRENT ASSESSMENT YEAR: Total Phase-In Value'); df['p3']=num('PRIOR ASSESSMENT YEAR 3: Total Assessment')
df['td']=pd.to_datetime(df['SALES SEGMENT 1: Transfer Date'].astype(str),format='%Y.%m.%d',errors='coerce')
r=df[df['Land Use Code'].isin(['Residential (R)','Town House (TH)','Residential Condominium (U)'])&(df['RECORD KEY: Owner Occupancy Code']=='H')].copy()
r['hq']=r['Homestead Qualification Code'].fillna('blank')
b=r[(r.hq=='blank')&(r.td<'2023-01-01')&(r.p3>0)]
b['cf']=((b.phase-b.p3*1.03**3).clip(lower=0))*0.01
print('blank H owners who bought before 2023:',len(b))
print('share with positive counterfactual credit',round((b.cf>0).mean(),3),' mean $',round(b.cf.mean(),0),' median among positive $',round(b.cf[b.cf>0].median(),0),' total $',round(b.cf.sum(),0))
print('p90 $',round(b.cf.quantile(.9),0))
print(b['PRIOR ASSESSMENT YEAR 3: Total Assessment'].describe() if False else '')
