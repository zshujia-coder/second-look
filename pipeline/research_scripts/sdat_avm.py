import pandas as pd, numpy as np, sys
from sklearn.ensemble import HistGradientBoostingRegressor
df=pd.read_csv(sys.argv[1], low_memory=False)
df=df.rename(columns={c:c.split(' (')[0] for c in df.columns})
n=lambda c: pd.to_numeric(df[c],errors='coerce')
df['price']=n('SALES SEGMENT 1: Consideration')
df['td']=pd.to_datetime(df['SALES SEGMENT 1: Transfer Date'].astype(str),format='%Y.%m.%d',errors='coerce')
df['fcv']=n('CURRENT CYCLE DATA: Land Value')+n('CURRENT CYCLE DATA: Improvements Value')
df['land']=n('CURRENT CYCLE DATA: Land Value')
df['asd']=df['CURRENT CYCLE DATA: Date Assessed'].astype(str)
df['yb']=n('C.A.M.A. SYSTEM DATA: Year Built'); df['sqft']=n('C.A.M.A. SYSTEM DATA: Structure Area'); df['lot']=n('C.A.M.A. SYSTEM DATA: Land Area')
df['lat']=n('MDP Latitude'); df['lon']=n('MDP Longitude'); df['zip']=n('PREMISE ADDRESS: Zip Code')
df['lu']=df['Land Use Code'].astype('category').cat.codes; df['grade']=df['C.A.M.A. SYSTEM DATA: Dwelling Grade Code and Description'].astype('category').cat.codes
s=df[df['Land Use Code'].isin(['Residential (R)','Town House (TH)','Residential Condominium (U)'])
     &df['SALES SEGMENT 1: How Conveyed Ind.'].str.startswith('Private arms-length transfer, Improved',na=False)
     &df.asd.isin(['2024.01','2025.01'])&(df.price>=50000)&(df.fcv>0)].copy()
s=s[(s.fcv/s.price).between(0.3,3)]
s['m']=(s.td.dt.year-2025)*12+s.td.dt.month
tr=s[(s.td>='2025-01-01')&(s.td<'2026-01-01')]; te=s[s.td>='2026-01-01']
print('train',len(tr),'test',len(te), te.td.min(), te.td.max())
y=lambda d: np.log(d.price)
# baseline: SDAT value scaled by train median ratio
k=np.median(np.log(tr.price)-np.log(tr.fcv)); base=np.log(te.fcv)+k
feats=['fcv','land','yb','sqft','lot','lat','lon','zip','lu','grade','m']
X=lambda d: np.column_stack([np.log(d.fcv),np.log(d.land.clip(lower=1)),d.yb,d.sqft,d.lot,d.lat,d.lon,d.zip,d.lu,d.grade,d.m])
mdl=HistGradientBoostingRegressor(max_iter=400,learning_rate=0.05,random_state=0).fit(X(tr),y(tr)-np.log(tr.fcv))
pred=np.log(te.fcv)+mdl.predict(X(te))
def rep(nm,p):
    e=y(te)-p; r=np.exp(-e)  # predicted/actual ratio
    med=np.median(r); cod=100*np.mean(np.abs(r-med))/med
    print(f"{nm}: MAE(log)={np.mean(np.abs(e)):.4f}  median ratio={med:.3f} COD={cod:.1f} share within 10%={np.mean(np.abs(np.exp(e)-1)<0.10):.3f}")
    return r
rb=rep('baseline SDAT*k',base); rm=rep('GBM on SDAT+feats',pred)
dec=pd.qcut(te.price,5,labels=False)
print('baseline ratio by price quintile',pd.Series(rb).groupby(dec.values).median().round(3).tolist())
print('model ratio by price quintile',pd.Series(rm).groupby(dec.values).median().round(3).tolist())
# over-assessment flag: SDAT/actual >1.10 
print('share of 2026 sales where SDAT value > sale price*1.0:', np.mean(te.fcv>te.price).round(3), ' >1.1x:', np.mean(te.fcv>1.1*te.price).round(3))
# --- appeal flag precision test (no sale price used to flag) ---
fcv_adj=np.log(te.fcv)+k           # SDAT value moved to market level with train-period ratio
gap=fcv_adj-pred                    # SDAT (adj) minus model value, log
over_true=(fcv_adj-y(te))>np.log(1.10)   # truly over-assessed by >10% vs actual sale
for thr in [0.05,0.10,0.15]:
    f=gap>np.log(1+thr)
    print(f"flag SDAT>model*{1+thr:.2f}: flagged {f.mean():.3f} of sales; precision(true >10% over) {over_true[f].mean():.3f}; base rate {over_true.mean():.3f}; recall {f[over_true].mean():.3f}")
