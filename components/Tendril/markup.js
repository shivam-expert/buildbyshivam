// Static markup of the Tendril page, ported from the "Tendril — hand-tied flowers" design.
// Everything dynamic (stems, labels, builder, care, FAQ…) is filled in by ./script.js.

const MARKUP = `
<nav id="nav">
  <a class="mark" href="#top">Tendril</a>
  <div class="links"><a href="#story">The stems</a><a href="#build">Build one</a><a href="#care">Care</a><a href="#faq">Questions</a></div>
  <a class="bag" href="#build"><span>Bag</span><b id="bagN">0</b></a>
</nav>

<section id="story">
 <div class="stage" id="stage">
  <svg id="art" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet" role="img" aria-label="A hand-tied bouquet that unties into separate stems and then gathers in a vase as you scroll">
   <defs id="defs">
    <linearGradient id="vg" x1="0" x2="1"><stop offset="0" stop-color="#1f4a3d"/><stop offset=".45" stop-color="#3f7a63"/><stop offset="1" stop-color="#173a30"/></linearGradient>
    <linearGradient id="stemg" x1="0" x2="1"><stop offset="0" stop-color="#3c6a3a"/><stop offset=".5" stop-color="#6c9a5e"/><stop offset="1" stop-color="#3c6a3a"/></linearGradient>
    <radialGradient id="leafg" cx=".35" cy=".35"><stop offset="0" stop-color="#86b277"/><stop offset="1" stop-color="#3f6e3c"/></radialGradient>
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#0b1a3a" flood-opacity=".28"/></filter>
   </defs>
   <text id="word" class="word" x="500" y="800" text-anchor="middle" font-size="300" fill="#fff">Tendril</text>
   <g id="labels"></g>
   <g id="stems"></g>
   <g id="vase" opacity="0">
    <ellipse cx="500" cy="926" rx="150" ry="16" fill="#000" opacity=".18"/>
    <path d="M438 590C430 645 380 685 382 765C384 865 430 920 500 920C570 920 616 865 618 765C620 685 570 645 562 590Z" fill="url(#vg)"/>
    <path d="M415 700C402 740 404 820 432 870" stroke="#fff" stroke-opacity=".28" stroke-width="10" fill="none" stroke-linecap="round"/>
    <ellipse cx="500" cy="590" rx="62" ry="10" fill="#163a2f"/>
   </g>
   <g id="ribbon">
    <path d="M0 0C-40-34-96-30-92 6C-88 34-40 22 0 0C40 22 88 34 92 6C96-30 40-34 0 0Z" fill="#d8452f"/>
    <path d="M0 0C-30-20-70-20-72 2C-60 14-30 10 0 0Z" fill="#ef6a50" opacity=".7"/>
    <path d="M-4 4C-20 60-46 110-70 150M4 4C20 64 34 120 62 160" stroke="#d8452f" stroke-width="12" fill="none" stroke-linecap="round"/>
    <rect x="-16" y="-14" width="32" height="28" rx="8" fill="#b5341f"/>
   </g>
  </svg>

  <div class="copy" id="t1">
   <h1>Tied by hand. Made to come apart.</h1>
   <p>Seasonal stems from the morning market, spiralled and tied in our studio, and at your door by noon.</p>
   <div class="cue"><i></i>Scroll to untie</div>
  </div>
  <div class="copy" id="t2">
   <h2>Every stem earns its place.</h2>
   <p>Nine kinds of stem, bought at the flower market at five, rested a day in deep water, then turned into one spiral by hand. Hover a stem to meet it.</p>
  </div>
  <div class="copy" id="t3">
   <h2>Straight into the vase.</h2>
   <p>Snip the ribbon, trim an inch off the stems and it stands up on its own. The spiral keeps its shape in any vase you own.</p>
   <div class="row"><a class="btn solid mag" href="#build">Build yours</a><a class="btn ghost mag" href="#care">How to care for it</a></div>
  </div>
  <div class="prog" id="prog"><span></span><span></span><span></span></div>
 </div>
</section>

<div class="marq" aria-label="This week's stems"><div class="track" id="marq"></div></div>

<section class="band" id="build">
 <div class="wrap">
  <h2>Build one for tomorrow.</h2>
  <p class="lede">Choose the colours and the size. We choose the stems from that morning's market and tie them to match.</p>
  <div class="builder">
   <div class="preview">
    <svg id="mini" viewBox="0 0 1000 1000" aria-label="Preview of your bouquet"></svg>
    <div class="gift" id="giftCard"><small>Your card</small><span id="giftTxt">Happy Tuesday. Thought these might help.</span></div>
   </div>
   <form id="form" novalidate>
    <div class="field"><span class="lbl" id="palL">Palette</span><div class="chips" role="radiogroup" aria-labelledby="palL" id="pals"></div></div>
    <div class="field"><span class="lbl" id="sizeL">Size</span><div class="chips" role="radiogroup" aria-labelledby="sizeL" id="sizes"></div></div>
    <div class="field"><span class="lbl" id="dayL">Delivery day</span><div class="chips" role="radiogroup" aria-labelledby="dayL" id="days"></div></div>
    <div class="field">
     <label class="tog"><input type="checkbox" id="vaseOn"> Add a stoneware vase (+$32)</label>
     <label class="tog"><input type="checkbox" id="subOn"> Repeat every week, 10% off each delivery</label>
    </div>
    <div class="field"><label for="msg">Gift card message</label><textarea id="msg" maxlength="160">Happy Tuesday. Thought these might help.</textarea><div class="count" id="cnt"></div></div>
    <div class="total"><div class="sum"><span id="sum">$85</span><small id="sumNote">One delivery</small></div><button class="btn solid mag" type="submit" id="add">Add to bag</button></div>
    <div class="note">Concept site: brand, prices and delivery times are sample content.</div>
   </form>
  </div>
 </div>
</section>

<section class="band" id="journey">
 <div class="wrap">
  <h2>From the market to your table in a day and a half.</h2>
  <p class="lede">Order before 8pm and this is what happens to your flowers.</p>
  <ol class="steps" id="steps"></ol>
 </div>
</section>

<section class="band" id="care">
 <div class="wrap care">
  <div class="glass"><svg id="careArt" viewBox="0 0 400 400" aria-label="A vase whose water level and stem freshness change by day"></svg></div>
  <div>
   <h2>A week with your flowers.</h2>
   <p class="lede">Tap through the days. Most of our bouquets last seven to ten days with this routine.</p>
   <div class="days" id="careDays"></div>
   <div class="tip" id="tip"></div>
   <div class="meter"><i id="fresh"></i></div>
   <div class="meterL" id="freshL"></div>
  </div>
 </div>
</section>

<section class="band" id="faq">
 <div class="wrap">
  <h2>Questions people ask before ordering.</h2>
  <p class="lede"></p>
  <div id="faqs"></div>
 </div>
</section>

<section class="band" id="news">
 <div class="wrap">
  <div><h2>The Monday list.</h2><p>One email a week: what we bought at the market, what's about to vanish, and the stem we can't stop putting in everything.</p></div>
  <div>
   <form class="sub-f" id="subF" novalidate><label for="em" style="position:absolute;left:-9999px">Email</label><input id="em" type="email" placeholder="you@example.com" autocomplete="email"><button class="btn mag" type="submit">Join the list</button></form>
   <div id="newsMsg" aria-live="polite"></div>
  </div>
 </div>
</section>

<footer>
 <div class="wrap">
  <div class="mark" id="fmark">Tendril</div>
  <div><p>Hand-tied flowers, delivered by noon.</p><p>Orders close at 8pm for next-day delivery.</p></div>
 </div>
</footer>
<div class="toast" id="toast" role="status"></div>
`;

export default MARKUP;
