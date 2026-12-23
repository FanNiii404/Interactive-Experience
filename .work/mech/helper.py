import json, pathlib, numpy as np, functools
source=json.loads(pathlib.Path('.work/mech/decode.json').read_text())
def mesh(name):
    return [tuple(v) for v in source[name][0]],source[name][1]
@functools.lru_cache(None)
def comp(name):
    p,tris=mesh(name)
    parents=list(range(len(p))); cache={}
    def root(i):
        while parents[i]!=i:
            parents[i]=parents[parents[i]]
            i=parents[i]
        return i
    for i,v in enumerate(p):
        k=tuple(round(t,5) for t in v)
        if k in cache: parents[i]=cache[k]
        else: cache[k]=i
    for a,b,c in tris: 
        ra,rb,rc=root(a),root(b),root(c)
        parents[rc]=parents[rb]=ra
    result={}
    for a,b,c in tris:
        result.setdefault(root(a),[]).extend([p[a],p[b],p[c]])
    return sorted(result.values(),key=len,reverse=True)
def pr(name,limit=18,minn=0,f=lambda mn,mx: True):
    groups=comp(name)
    print('---',name,'components',len(groups))
    n=0
    for g in groups:
        mins=tuple(min(v)for v in zip(*g))
        maxs=tuple(max(v)for v in zip(*g))
        if not f(mins,maxs):continue
        if len(g)//3<minn or n>=limit:break
        n+=1
        print(len(g)//3,' '.join('%.3f'%i for i in mins),' -> ',' '.join('%.3f'%i for i in maxs),' center ',' '.join('%.3f'%((x+y)*.5) for x,y in zip(mins,maxs)))


def info(name):
    for i,g in enumerate(comp(name)):
        p=np.array(g)
        m=p.min(axis=0);M=p.max(axis=0);c=(m+M)/2;s=M-m
        yield i,len(p)//3,p,c,s
