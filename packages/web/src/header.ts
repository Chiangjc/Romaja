// 手機上語言分頁放不下時可以左右滑（style.css）：一進來先把目前這一頁的分頁捲進畫面
const nav = document.querySelector<HTMLElement>(".tool-switch");
const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
if (nav && current && nav.scrollWidth > nav.clientWidth) {
  nav.scrollLeft = current.offsetLeft - nav.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
}
