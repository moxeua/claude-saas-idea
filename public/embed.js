/* Fairest ballot inside your page. <script src=".../embed.js" data-ballot="paper/ballot" async></script> */
(function () {
  var me = document.currentScript;
  if (!me) return;
  var home = new URL(me.src).origin;
  var path = (me.getAttribute("data-ballot") || "").replace(/^\/+|\/+$/g, "");
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(path)) return;
  var frame = document.createElement("iframe");
  frame.src = home + "/embed/" + path;
  frame.title = me.getAttribute("data-title") || "Ballot";
  frame.style.cssText = "width:100%;height:800px;border:0;display:block";
  me.parentNode.insertBefore(frame, me);
  window.addEventListener("message", function (e) {
    if (e.origin !== home || e.source !== frame.contentWindow || !e.data) return;
    if (e.data.fairest === "height" && e.data.height > 0) frame.style.height = Math.min(e.data.height, 60000) + "px";
    if (e.data.fairest === "top") frame.scrollIntoView({ block: "start" });
  });
})();
