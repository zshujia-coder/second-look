import pandas as pd, sys
df=pd.read_csv(sys.argv[1], low_memory=False)
df=df.rename(columns={c:c.split(' (')[0] for c in df.columns})
n=lambda c: pd.to_numeric(df[c],errors='coerce').fillna(0)
df['base']=n('BASE CYCLE DATA: Land Value')+n('BASE CYCLE DATA: Improvements Value')
df['cur']=n('CURRENT CYCLE DATA: Land Value')+n('CURRENT CYCLE DATA: Improvements Value')
g=df[df['CURRENT CYCLE DATA: Date Assessed'].astype(str)=='2026.01']
print('group2 rows',len(g)); print(g['Land Use Code'].value_counts())
for name,lu in [('R+TH+U',['Residential (R)','Town House (TH)','Residential Condominium (U)']),('R+TH+U+A+RC',['Residential (R)','Town House (TH)','Residential Condominium (U)','Agricultural (A)','Residential Commercial (RC)']),('all non-exempt',None)]:
    s=g[g['Land Use Code'].isin(lu)] if lu else g[~g['Land Use Code'].astype(str).str.startswith('Exempt')]
    print(name, len(s), f"{s.base.sum():,.0f} -> {s.cur.sum():,.0f}  {100*(s.cur.sum()/s.base.sum()-1):.2f}%", 'improved n',(s['BASE CYCLE DATA: Improvements Value']>0).sum() if False else (pd.to_numeric(s['CURRENT CYCLE DATA: Improvements Value'],errors='coerce')>0).sum(), 'increased',((s.cur>s.base)&(pd.to_numeric(s['CURRENT CYCLE DATA: Improvements Value'],errors='coerce')>0)).sum())
