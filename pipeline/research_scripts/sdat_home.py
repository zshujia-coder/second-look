import pandas as pd, numpy as np, sys
df=pd.read_csv(sys.argv[1], low_memory=False)
df=df.rename(columns={c:c.split(' (')[0] for c in df.columns})
num=lambda s: pd.to_numeric(s, errors='coerce')
res=df[df['Land Use Code'].isin(['Residential (R)','Town House (TH)','Residential Condominium (U)'])].copy()
res['hq']=res['Homestead Qualification Code'].fillna('blank')
print(pd.crosstab(res['RECORD KEY: Owner Occupancy Code'],res['hq']))
res['cur']=num(res['CURRENT ASSESSMENT YEAR: Total Assessment']); res['prior']=num(res['PRIOR ASSESSMENT YEAR: Total Assessment'])
res['credit']=num(res['TAX ROLL VALUES: County Assessment Credit'])
res['hp']=num(res['TAX ROLL VALUES: Homeowner Program Total Credit'])
print(res.groupby('hq')[['cur','prior','credit','hp']].agg(['mean','count']).round(0))
h=res[res['RECORD KEY: Owner Occupancy Code']=='H']
print('owner-occ H residential:',len(h),' blank homestead:',(h.hq=='blank').sum(), ' share', round((h.hq=='blank').mean(),3))
