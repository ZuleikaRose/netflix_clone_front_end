// Writes dist/noindex.html: the built page with its robots meta tag set to noindex. vercel.json
// serves it at the private addresses (sign-in, account, settings), so their HTML agrees with the
// X-Robots-Tag: noindex header those addresses get. Runs after every build (npm postbuild).
import { readFileSync, writeFileSync } from "node:fs";

const html = readFileSync("dist/index.html", "utf8");
const tag = /<meta name="robots" content="[^"]*"/;
if (!tag.test(html)) throw new Error("dist/index.html has no robots meta tag");
writeFileSync("dist/noindex.html", html.replace(tag, `<meta name="robots" content="noindex"`));
console.log("noindex-html: wrote dist/noindex.html");
