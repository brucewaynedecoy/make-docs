import ts from 'typescript';
import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {expect,it} from 'vitest';
import inventory from './p16-checkout-readers.json';
it('MD10-K22: new SQL readers outside audited accessors require the bound-row rule',()=>{
 const allowed=new Set(inventory.map(r=>`${r.file}:${r.accessor}`));const violations:string[]=[];
 const root=path.resolve(import.meta.dirname,'../src');
 function scan(dir:string){for(const entry of readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())scan(file);else if(file.endsWith('.ts')){const sf=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);function walk(n:ts.Node){if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)||ts.isTemplateExpression(n)){const sql=n.getText(sf);if(/installation_checkouts/i.test(sql)&&/SELECT/i.test(sql)&&(/root_path/i.test(sql)||/\*/.test(sql))){let p:ts.Node|undefined=n.parent;while(p&&!ts.isFunctionDeclaration(p)&&!ts.isMethodDeclaration(p))p=p.parent;const name=p&&(ts.isFunctionDeclaration(p)||ts.isMethodDeclaration(p))?p.name?.getText(sf):undefined;const key=`${path.relative(root,file).split(path.sep).join('/')}:${name??'<module>'}`;if(!allowed.has(key)&&!/(?:root_path\s+IS\s+NOT\s+NULL|claim_state\s*=\s*'bound')/i.test(sql))violations.push(key);}}ts.forEachChild(n,walk);}walk(sf);}}}scan(root);expect(violations).toEqual([]);
});
