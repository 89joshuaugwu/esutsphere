import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { once } from "node:events";

const require = createRequire(import.meta.url);
const host = "127.0.0.1";
const port = Number(process.env.SMOKE_PORT || 3178);
const baseURL = `http://${host}:${port}`;
const server = spawn(process.execPath,[require.resolve("next/dist/bin/next"),"start","-H",host,"-p",String(port)],{
  stdio:"inherit", env:{...process.env,NEXT_TELEMETRY_DISABLED:"1"}
});
let browser;
const problems = new Set();
const routes = ["/","/library","/explore","/blog","/login","/signup","/contact","/about","/privacy","/terms","/forbidden"];
let checks = 0;
const button = (p,name) => p.getByRole("button",{name,exact:typeof name === "string"});
async function go(page,path) {
  const res = await page.goto(path,{waitUntil:"load"});
  assert.equal(res.status(),200,path);
  await page.evaluate(()=>document.fonts.ready);
  return res;
}

try {
  for (let i=0;i<80;i++) {
    if (server.exitCode !== null) throw Error("Test server stopped unexpectedly");
    if (await fetch(baseURL).then(res=>res.ok).catch(()=>false)) break;
    await sleep(250);
  }
  browser=await chromium.launch({executablePath: process.env.BROWSER_PATH || undefined});
  const ctx=await browser.newContext({baseURL,reducedMotion:"reduce"});
  const page=await ctx.newPage();
  page.setDefaultTimeout(6500);
  page.on("pageerror",e=>problems.add(page.url()+" "+e.message));
  for (const mode of ["light","dark"]) {
    await page.emulateMedia({colorScheme:mode, reducedMotion:"reduce"});
    for (const path of routes) {
      const result=await go(page,path);
      assert.equal(result.headers()["x-content-type-options"],"nosniff");
      assert.equal(await page.locator("html").getAttribute("data-theme"),mode);
      for (const width of [320,360,390,768,1024,1280,1440]) {
        await page.setViewportSize({width,height:900});
        await page.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await document.fonts.ready;});
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        if(overflow>1) problems.add([path,width,mode,"overflow",overflow].join(" "));
        checks++;
      }
      await page.setViewportSize({width:mode==="light" ? 1280 : 390,height:900});
      await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
      const issues=await page.evaluate(async()=>{
        const {violations}=await window.axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}});
        return violations.map(v=>[v.id, v.nodes.slice(0,4).map(n=>[n.target[0],n.failureSummary.slice(0,130)])]);
      });
      for(const issue of issues) problems.add([mode,path,JSON.stringify(issue)].join(" "));
      if(await page.locator("img").evaluateAll(imgs=>imgs.some(i=>i.complete && !i.naturalWidth))) problems.add("Broken image "+path);
    }
    console.log("Layout and accessibility scan completed",mode);
  }
  await page.setViewportSize({width:390,height:844});
  await go(page,"/");
  await button(page,"Switch to light mode").click();
  await page.reload();
  await button(page,"Switch to dark mode").waitFor();
  await button(page,"Open menu").click();
  assert.equal(await page.locator("#compact-nav").isVisible(),true);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#compact-nav").isVisible(),false);
  await page.getByText("Can I use my AcadeGrade login?").click();
  assert.equal(await page.locator("#faq details[open]").count(),1);
  await button(page,/Solving quadratic/).click();
  const modal=page.getByRole("dialog");
  await modal.getByText("Check your answer").click();
  await button(modal,"Save").click();
  const download=page.waitForEvent("download");
  await modal.getByText("Download",{exact:true}).click();
  assert.match((await download).suggestedFilename(),/MTH 101-revision.txt/);
  await page.keyboard.press("Escape");
  await page.reload();
  await button(page,"Saved guides").click();
  await page.locator(".guide").first().waitFor();
  assert.equal(await page.locator(".guide").count(),1);
  await button(page,"Open menu").click();
  await page.locator("#compact-nav").getByText("Library").click();
  await page.waitForURL("**/library");
  await page.getByLabel("Search library").fill("CSC101");
  await button(page,/Converting binary/).waitFor();
  assert.equal(await page.locator(".guide").count(),1);
  await button(page,"Filters").click();
  await page.locator("#library-filters select").first().selectOption({index:1});
  await page.getByText("Clear search and filters").click();
  assert.equal(await page.locator(".guide").count(),4);
  await go(page,"/explore");
  await button(page,"Top contributors").click();
  await button(page,"Revision guides").click();
  await button(page,/Speed and displacement/).click();
  await modal.getByLabel("Close guide").click();
  await go(page,"/blog");
  await button(page,"Technology").click();
  assert.equal(await page.getByText("Loading more posts...").count(),0);
  for (const path of ["/signup","/login"]) {
    await go(page,path);
    assert.equal(await button(page,/Continue with AcadeGrade/).isDisabled(),true);
    if(path==="/signup") {
      await button(page,"Lecturer").click();
      assert.equal(await button(page,"Lecturer").getAttribute("aria-pressed"),"true");
      await button(page,"Student").click();
    } else {
      await page.locator("#email").fill("reader@example.invalid");
      await button(page,"Forgot password?").click();
      assert.equal(await modal.getByLabel("Email address").inputValue(),"reader@example.invalid");
      await page.keyboard.press("Escape");
      await modal.waitFor({state:"hidden"});
    }
  }
  // Importing PDF.js on the server used to break direct visits even for a missing document.
  await go(page,"/library/reader-smoke-test");
  await page.getByRole("heading",{name:"Resource unavailable"}).waitFor();
  for (const path of ["/admin","/class-admin","/dashboard","/notifications","/feed","/blog/write","/onboarding/step-1"]) {
    await go(page,path);
    await page.waitForURL("**/login");
  }
  console.log("Theme, menus, guides, downloads, filters, auth UI and redirects passed");
  for (const endpoint of ["verification","profile","upload","send-email","notifications/send","send-otp","verify-otp"]) {
    const res=await ctx.request.post("/api/"+endpoint,{data:{email:"reader@example.invalid",purpose:"email_verification"}});
    assert.equal(res.status(),401,endpoint);
    assert.match(res.headers()["cache-control"],/no-store/);
  }
  for (const endpoint of ["reset-password","notifications","test-service-account"]) {
    assert.equal((await ctx.request.post("/api/"+endpoint)).status(),404,endpoint);
  }
  await go(page,"/library");
  await page.evaluate(()=>navigator.serviceWorker.ready);
  const cached=await page.evaluate(async()=>{const keys=await caches.keys();return (await Promise.all(keys.map(async k=>(await(await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)))).flat().sort()});
  assert.deepEqual(cached,["/brand/app-192.png","/offline.html"]);
  await ctx.setOffline(true);
  await page.goto("/dashboard");
  await page.getByText("You’re offline").waitFor();
  await ctx.setOffline(false);
  console.log("Access checks, response headers and offline cache passed");
  console.log("Layout checks:",checks,"Accessibility scans:",routes.length*2);
  assert.equal(problems.size,0,"See reported issues");
} finally {
  for (const problem of problems) console.error("ISSUE",problem);
  await browser?.close();
  if (server.exitCode===null) {
    const stopped=once(server,"exit");
    server.kill("SIGTERM");
    await stopped;
  }
}
