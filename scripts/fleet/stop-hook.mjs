// Loaded into a real Make Docs process with NODE_OPTIONS. It stops the process right before one
// project file write. "kill" ends the process as a power loss does. "fail" gives a disk error.
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';

const { MAKE_DOCS_FLEET_STOP_ROOT: root, MAKE_DOCS_FLEET_STOP_AFTER: after, MAKE_DOCS_FLEET_STOP_MODE: mode } = process.env;
if (root && after) {
  const write = fs.writeFileSync;
  let count = 0;
  fs.writeFileSync = function writeFileSync(target, ...rest) {
    const relative = typeof target === 'string' ? path.relative(root, target) : '..';
    const ownsFile = !relative.startsWith('..') && !path.isAbsolute(relative) && !relative.startsWith(path.join('.make-docs', 'backup'));
    if (ownsFile && count++ === Number(after)) {
      if (mode === 'fail') throw Object.assign(new Error('EIO: simulated disk error'), { code: 'EIO' });
      process.kill(process.pid, 'SIGKILL');
    }
    return write.call(this, target, ...rest);
  };
  syncBuiltinESMExports();
}
