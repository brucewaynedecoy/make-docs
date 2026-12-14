import os,tempfile,subprocess,json,pathlib,hashlib
base=pathlib.Path(tempfile.mkdtemp(prefix='p9-transfer-'));tar=pathlib.Path(os.environ['P9_TARBALL'])
def env(n):
 r=base/n;r.mkdir(exist_ok=True)
 e=dict(os.environ)
 for key,folder in [('HOME','home'),('MAKE_DOCS_HOME','store'),('CODEX_HOME','codex'),('CLAUDE_CONFIG_DIR','claude'),('XDG_CONFIG_HOME','config'),('npm_config_prefix','prefix')]:
  p=r/folder;p.mkdir(exist_ok=True);e[key]=str(p)
 return e
def call(n,args,cwd=None):
 e=env(n);exe=base/n/'prefix/bin/make-docs';r=subprocess.run([str(exe),*args],env=e,cwd=cwd or base/n/'project',capture_output=True,text=True)
 if r.returncode:raise Exception(str(args)+r.stdout+r.stderr)
 return r.stdout
for n in ['one','two']:
 e=env(n);subprocess.run(['npm','install','--prefix',str(base/n/'prefix'),str(tar),'--ignore-scripts','--no-audit','--no-fund'],env=e,check=True,capture_output=True)
 # package local binary via node_modules/.bin
 (base/n/'prefix/bin').mkdir();(base/n/'prefix/bin/make-docs').symlink_to(base/n/'prefix/node_modules/.bin/make-docs')
 (base/n/'project').mkdir();call(n,['setup','--yes','--no-codex','--no-claude-code','--no-github-copilot','--no-skills','--project-resources','none','--no-git-hooks'])
r=base/'one/project';cfg=r/'.make-docs/config.yaml'
original=cfg.read_text(); cfg.write_text('''\nfactory:
  workflows:
    example:
      type: custom-flow
      typeVersion: 1
      roles:
        builder:
          job: Build
          capabilities: [edit-files]
          returns: Result
      humanChannel: wait-in-session
''')
subprocess.run(['node','--input-type=module','-e',"import {parse,stringify} from 'yaml';import fs from 'node:fs';const file=process.argv[1];fs.writeFileSync(file,stringify({...parse(process.argv[2]),...parse(fs.readFileSync(file,'utf8'))}));",str(cfg),original],cwd=base/'one/prefix/node_modules',check=True)
f=r/'docs/assets/project/factory/workflows';f.mkdir(parents=True,exist_ok=True);(f/'custom-flow.md').write_text('Type version: 1\n\n# Portable\n')
s=json.loads(call('one',['factory','pattern','save','--from-workflow','example','--name','Portable','--target-root',str(r),'--json']))
assert s['result']=='ok';print(json.dumps(s)[:500]);out=base/'transfer.json';call('one',['factory','pattern','export','Portable@1','--out',str(out),'--json'])
# Remove source checkout before destination import.
import shutil
shutil.rmtree(r/'.make-docs');shutil.rmtree(r/'docs')
first=json.loads(call('two',['factory','pattern','import',str(out),'--json']));assert first['value']['result']=='imported';print(json.dumps(first))
again=json.loads(call('two',['factory','pattern','import',str(out),'--json']));assert again['value']['result']=='already-present';print(json.dumps(again))
print('tarball SHA-256 '+hashlib.sha256(tar.read_bytes()).hexdigest())
