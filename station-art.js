"use strict";

const XiantuStationArt = (() => {
  const atlases = [
    [1, "山门 青竹坞 杏花坞 灵药圃 隐鹤峰 听雪台 丹霞洞 碧玉矿 镜月湖 碧泉谷 青莲泽 白鹭洲 无尘岛 清音观 藏经阁 茶马栈"],
    [2, "听松台 悟道碑 观星崖 坊市 霜林秘宝 野渡机缘 云海机缘 沧海遁阵 竹林遁阵 太虚传阵 渡劫台 灵火祭台 霜羽巢 寒蛟潭 青藤窟 石火窟"],
    [6, "紫霄观 寒钟寺 浮星观 归鹤观 留云观 栖星阁 星罗阁 玉简阁 凝霞阁 藏星阁 丹华阁 竹影驿 夜雨栈 浮云栈 归鸿驿 青莲驿"],
    [3,"太虚门 抱云坞 松月坞 碧霞坪 银松谷 流萤谷 栖霞谷 瑶花谷 龙涎草圃 伏龙坪 栖凰峰 云根崖 碧霄峰 晓风岭 玉烟岭 无相峰"],
    [4,"昆仑秘境 玄铁岭 墨玉岭 碎星崖 玄狐岭 紫藤洞 龙脊洞 紫烟洞 琉璃窟 白石窟 月影矿 玄晶滩 镜雪潭 灵犀涧 鸣玉涧 回音涧"],
    [5,"净尘泉 清霜泉 玉露泉 返照泉 清辉泉 流光池 照月泉 石莲坞 青霭泽 观澜泽 天河灵池 洗剑池 落星沙洲 归鹭泽 闻潮礁 浮岛机缘"],
    [7,"鹤鸣台 闭关谷 竹露台 桂影台 霞光台 洗髓台 照虚台 凝真台 玄光碑 问月碑 问天台 群星机缘 青岚集 千灯坊 丹凤集 云外坊市"],
    [8,"灵霄坊 听潮坊 雾海寻珍 渡月滩 寻月渡 寻风渡 飞虹渡 流霞渡 落星渡 星河洞天 雾隐坡 长霞台 白虹机缘 云鲸峡 云桥机缘 沉星渊"],
    [9,"银河传阵 归云传阵 星门传阵 还真传阵 霁云台 伏雷峰 栖雷崖 飞雪峰 雷音台 诛邪阵 赤石寨 玄霜谷 金鳞潭 月魄潭 落霞石 赤霞巢"],
  ];
  const namedAtlas = [[1, "杏花坞"], [2, "浮云栈"], [6, "青莲泽"]];
  const byArt = new Map();
  const textures = [];
  for (const [number, names] of atlases) {
    const sheet = new Image();
    names.split(" ").forEach((name, cell) => byArt.set(name, { sheet, cell, columns: 4 }));
    textures.push([sheet, "assets/stations-" + number + ".webp"]);
  }
  const namedSheet = new Image();
  const byNamedArt = new Map(namedAtlas.map(([cell, name]) => [name, { sheet: namedSheet, cell, columns: 3 }]));
  textures.push([namedSheet, "assets/stations-named-landmarks.webp"]);
  const marketPlaza = new Image();
  textures.push([marketPlaza, "assets/market-plaza.webp"]);
  let mobileReady;
  let ready;

  function loadAll(mobile = false) {
    if (ready) return ready;
    if (mobile) {
      return mobileReady ??= Promise.all(textures.map(([image, url]) =>
        load(image, url.replace("assets/", "assets/mobile/"))));
    }
    return ready = Promise.resolve(mobileReady).then(() =>
      Promise.all(textures.map(([image, url]) => load(image, url))));
  }

  function load(image, url) {
    return new Promise((resolve) => {
      image.onload = image.onerror = resolve;
      image.fetchPriority = "low";
      image.src = url + "?v=painted-20261206-2";
    });
  }

  function hasMarketPlaza(tile) {
    return Xiantu.isMarketPlaza(tile) && marketPlaza.naturalWidth > 0;
  }

  function draw(ctx, tile, x, y, size) {
    if (!tile) return false;
    if (hasMarketPlaza(tile)) {
      ctx.drawImage(marketPlaza, x - size / 2, y - size, size, size);
      return true;
    }
    const named = byNamedArt.get(tile.name);
    const art = (named?.sheet.naturalWidth ? named : null) ?? byArt.get(tile.name);
    if (!art?.sheet.naturalWidth) return false;
    const { sheet, columns } = art;
    const cell = sheet.naturalWidth / columns;
    const extent = art === named ? size * .9 : size;
    ctx.drawImage(sheet, (art.cell % columns) * cell, Math.floor(art.cell / columns) * cell, cell, cell,
      x - extent / 2, y - extent, extent, extent);
    return true;
  }

  return { draw, hasMarketPlaza, loadAll };
})();
