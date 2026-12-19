import hre from 'hardhat';
import {spawn} from 'node:child_process';
const server=await hre.network.createServer('hardhat','127.0.0.1',18545);
await server.listen();
try {
const test=spawn(process.execPath,['--env-file=.cache/mysql-8.4.13/.env.test','--test','backend/test/phase5.test.js','test/api/history.test.js','test/api/passports.test.js'],{env:{...process.env,TEST_LOCAL_RPC:'http://127.0.0.1:18545'},stdio:'inherit'});
process.exitCode=await new Promise(done=>test.once('exit',done));
}finally{await server.close()}
