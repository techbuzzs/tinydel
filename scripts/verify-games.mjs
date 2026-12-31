import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const root=process.argv[2] || "http://127.0.0.1:4271";
const browser=await chromium.launch({channel:"chrome",args:["--disable-webgl"]});
try {
 const page=await browser.newPage({viewport:{width:320,height:740}});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 const click=async name=>page.getByRole("button",{name,exact:true}).click();
 const first=()=>page.locator(".choices button,.kites button").first().click();
 const go=async path=>{const r=await page.goto(root+path);assert.equal(r.status(),200);};
 const events=[];
 await page.route("**/api/game-events",route=>{
  events.push(route.request().postDataJSON());
  return route.fulfill({status:204});
 });
 await go("/play/");
 const urls=await page.locator("#list a").evaluateAll(as=>as.map(a=>a.pathname));
 assert.equal(urls.length,47);
 assert.equal(urls.filter(path=>/\/(?:route|trail)-/.test(path)).length,24);
 assert.equal(urls.filter(path=>path.includes("/city-")).length,13);
 await page.click("summary");
 await page.locator("input").first().uncheck();
 await page.reload();assert.equal(await page.locator("#list a").count(),urls.length-1);
 for(const path of urls.slice(1)){
  await go(path);
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  if(path.includes("/auto/")){
   await first();await click("Try the clue");await first();
  }else if(path.includes("three-pins")){
   await first();await first();await first();
   assert((await page.getByText("Save my postcard").getAttribute("href")).startsWith("data:image/svg+xml"));
  }else{
   for(let i=0;i<(path.includes("duel")?6:3);i++){
    if(path.includes("photo"))await click("Take photo");else await first();
    await click(i===(path.includes("duel")?5:2)?"See result":"Next round");
   }
  }
  await page.getByText("Round complete").waitFor();
  assert((await page.locator('a[href^="https://wa.me"]').count())===1);
  const game=path.split("/").filter(Boolean).at(-1);
  await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{
   configurable:true,value:{writeText:async()=>{}}
  }));
  const shared=page.waitForRequest(r=>r.url().endsWith("/api/game-events")&&r.postDataJSON().event==="shared");
  await click("Copy link & result");
  assert.equal((await shared).postDataJSON().game,game);
  assert.deepEqual(events.filter(e=>e.game===game).map(e=>e.event),["played","completed","shared"]);
  console.log(path,"passed");
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
