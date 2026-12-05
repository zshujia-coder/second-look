import pandas as pd, sys
df=pd.read_csv(sys.argv[1], low_memory=False)
short={c:c.split(' (')[0] for c in df.columns}
df=df.rename(columns=short)
print(df.shape); print(list(df.columns))
for c in ['RECORD KEY: Owner Occupancy Code','Land Use Code','SALES SEGMENT 1: How Conveyed Ind.','Homestead Qualification Code','TAX ROLL VALUES: Tax Year','Assessment Cycle Year','CURRENT CYCLE DATA: Date Assessed','ADDITIONAL C.A.M.A. Data: Dwelling Type']:
    print('==',c); print(df[c].value_counts(dropna=False).head(15))
print(df['SALES SEGMENT 1: Transfer Date'].astype(str).str[:4].value_counts().sort_index().tail(12))
