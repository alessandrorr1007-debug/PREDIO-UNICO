import {readFileSync} from "node:fs";
export const temp=process.env.PREDIO_TEST_DIR;
const fixture=temp&&JSON.parse(readFileSync(temp+"/browser.json"));
export const commercialAccounts=temp?["seller","buyer"].map(key=>({email:fixture.accounts[key].email,password:fixture.password})):JSON.parse(readFileSync(".cache/phase6/t020-native-accounts.json"));
export const base=process.env.PREDIO_TEST_ORIGIN||"http://127.0.0.1:3000";
