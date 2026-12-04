/*!
 * 空军指数 · 共用工具体 (wzthandsome.cn)
 * 数据源：Open-Meteo（免费、免 key、允许跨域）
 * 说明：指数 = 本人拍的經驗公式 + 一點玄學；不是科學結論，空軍本人才負責。
 */
(function (global) {
  'use strict';

  var LAT = 29.4367;
  var LON = 119.2637;

  var API = 'https://api.open-meteo.com/v1/forecast' +
    '?latitude=' + LAT + '&longitude=' + LON +
    '&current=temperature_2m,relative_humidity_2m,precipitation,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m' +
    '&hourly=temperature_2m,precipitation,pressure_msl,wind_speed_10m,cloud_cover' +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,sunrise,sunset' +
    '&timezone=Asia%2FShanghai&forecast_days=3&wind_speed_unit=ms';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function fetchWeather() {
    return fetch(API, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('气象台返回 HTTP ' + res.status);
      return res.json();
    });
  }

  // 月相 0 = 朔，0.5 = 望
  function moonPhaseAt(date) {
    var synodic = 29.530588853;
    var ref = Date.UTC(2000, 0, 6, 18, 14) / 86400000;
    var days = date.getTime() / 86400000 - ref;
    var p = ((days % synodic) + synodic) % synodic / synodic;
    return p;
  }

  function gradeOf(s) {
    if (s >= 82) return { name: '翘班去钓', tone: 'acid', line: '这个指数不出门，鱼会替你可惜。' };
    if (s >= 64) return { name: '手感在线', tone: 'green', line: '可以出门，亮片带够。' };
    if (s >= 46) return { name: '可以一战', tone: 'orange', line: '口一般，靠找点和耐心。' };
    if (s >= 28) return { name: '空军预备役', tone: 'pink', line: '建议先踩点，别带太多期待。' };
    return { name: '建议在家', tone: 'gray', line: '今天鱼的情绪比你还稳定。' };
  }

  function airProbOf(s) {
    return Math.round(clamp(100 - s * 1.15, 3, 96));
  }

  function scorePoint(o) {
    var factors = [];
    var s = 50;
    function add(label, value, delta, note) {
      s += delta;
      factors.push({ label: label, value: value, delta: delta, note: note });
    }

    // 气压 + 3 小时趋势
    var p = o.pressure;
    var trend = p - o.pressure3hAgo;
    var pd, pn;
    if (p >= 1012 && p <= 1026) { pd = 8; pn = '在舒适区'; }
    else if (p > 1026) { pd = 3; pn = '高压偏闷'; }
    else if (p >= 1004) { pd = 2; pn = '略低但能钓'; }
    else { pd = -10; pn = '低压，鱼犯迷糊'; }
    if (trend > 1.5) { pd += 6; pn += '，还在回升'; }
    else if (trend < -1.5) { pd -= 8; pn += '，正在往下掉'; }
    else { pd += 2; pn += '，趋势稳'; }
    add('气压', p.toFixed(0) + ' hPa（3h ' + (trend >= 0 ? '+' : '') + trend.toFixed(1) + '）', pd, pn);

    // 风
    var w = o.wind, wd, wn;
    if (w < 1) { wd = -4; wn = '几乎无风，水面太静，鱼警觉'; }
    else if (w < 3) { wd = 7; wn = '微风起波，漫射光，最佳'; }
    else if (w < 5) { wd = 2; wn = '风有点大，但还能抛'; }
    else if (w < 8) { wd = -6; wn = '抛投开始飘，控饵变难'; }
    else { wd = -12; wn = '这风，建议回家'; }
    add('风', w.toFixed(1) + ' m/s', wd, wn);

    // 气温
    var t = o.temp, td, tn;
    if (t < 5) { td = -10; tn = '水温低，鱼缩在深潭不动'; }
    else if (t < 12) { td = -3; tn = '冬季模式：慢收、长停顿'; }
    else if (t < 20) { td = 8; tn = '不冷不热，鱼愿意动'; }
    else if (t < 28) { td = 6; tn = '活跃，注意别把鱼热着'; }
    else { td = -4; tn = '太热，鱼躲阴凉'; }
    add('气温', t.toFixed(1) + ' ℃', td, tn);

    // 云量
    var c = o.cloud, cd, cn;
    if (c < 20) { cd = -2; cn = '大太阳，人和影子都太显眼'; }
    else if (c < 60) { cd = 5; cn = '光柔和，鱼不容易被惊'; }
    else if (c < 90) { cd = 3; cn = '阴天，稳定发挥'; }
    else { cd = 0; cn = '全阴，凑合'; }
    add('云量', c.toFixed(0) + '%', cd, cn);

    // 降水
    var r = o.precip, rd, rn;
    if (r <= 0.02) { rd = 2; rn = '不下雨，正常发挥'; }
    else if (r < 0.5) { rd = 5; rn = '小雨增氧，口会开'; }
    else if (r < 2) { rd = -2; rn = '雨有点大，视线和抛投都难受'; }
    else { rd = -10; rn = '别去了，去了也是给鱼送伞'; }
    add('降水', (r < 0.05 ? '0' : r.toFixed(1)) + ' mm/h', rd, rn);

    // 月相（玄学）
    var mp = o.moon;
    var nearFull = Math.min(Math.abs(mp - 0), Math.abs(mp - 1), Math.abs(mp - 0.5));
    var md = 0, mn = '月相无感，纯装饰';
    if (nearFull < 0.08) { md = 3; mn = '朔/望，玄学加成（不保证）'; }
    add('月相', Math.round(mp * 100) + '% 相位', md, mn);

    return { score: Math.round(clamp(s, 0, 100)), factors: factors };
  }

  function analyze(w) {
    var cur = w.current || {};
    var h = w.hourly || {};
    var d = w.daily || {};
    var times = h.time || [];
    if (!times.length) throw new Error('没有小时数据');

    var nowKey = String(cur.time || '').slice(0, 13);
    var idx = -1;
    for (var i = 0; i < times.length; i++) {
      if (times[i].slice(0, 13) === nowKey) { idx = i; break; }
    }
    if (idx < 0) idx = 0;

    function pointAt(i) {
      var time = h.time[i];
      var date = new Date(time + ':00');
      return Object.assign({
        time: time,
        label: time.slice(11, 13) + '时'
      }, scorePoint({
        temp: h.temperature_2m[i],
        pressure: h.pressure_msl[i],
        pressure3hAgo: h.pressure_msl[Math.max(0, i - 3)],
        wind: h.wind_speed_10m[i],
        cloud: h.cloud_cover[i],
        precip: h.precipitation[i],
        moon: moonPhaseAt(date)
      }));
    }

    var hours = [];
    for (var k = 0; k < 24; k++) {
      if (idx + k >= times.length) break;
      hours.push(pointAt(idx + k));
    }

    // 最佳窗口：连续 3 小时平均分最高
    var best = { start: 0, end: 0, score: -1 };
    for (var j = 0; j + 2 < hours.length; j++) {
      var avg = (hours[j].score + hours[j + 1].score + hours[j + 2].score) / 3;
      if (avg > best.score) best = { start: j, end: j + 2, score: Math.round(avg) };
    }

    var nowPoint = pointAt(idx);
    var score = nowPoint.score;

    var dayLabels = ['今天', '明天', '后天'];
    var days = [];
    var dayCount = Math.min(3, (d.time || []).length);
    for (var n = 0; n < dayCount; n++) {
      var tAvg = (d.temperature_2m_max[n] + d.temperature_2m_min[n]) / 2;
      var ds = scorePoint({
        temp: tAvg,
        pressure: cur.pressure_msl || 1015,
        pressure3hAgo: cur.pressure_msl || 1015,
        wind: (d.wind_speed_10m_max[n] || 0) * 0.55,
        cloud: 60,
        precip: (d.precipitation_sum[n] || 0) / 12,
        moon: moonPhaseAt(new Date(d.time[n] + 'T12:00:00'))
      }).score;
      days.push({
        date: d.time[n],
        label: dayLabels[n] || d.time[n].slice(5),
        score: ds,
        tMax: Math.round(d.temperature_2m_max[n]),
        tMin: Math.round(d.temperature_2m_min[n]),
        precip: d.precipitation_sum[n],
        windMax: d.wind_speed_10m_max[n]
      });
    }

    return {
      updatedAt: cur.time,
      now: Object.assign({}, nowPoint, {
        grade: gradeOf(score),
        airProb: airProbOf(score),
        temp: cur.temperature_2m,
        wind: cur.wind_speed_10m,
        pressure: cur.pressure_msl,
        cloud: cur.cloud_cover,
        precip: cur.precipitation
      }),
      hours: hours,
      best: {
        label: hours[best.start] ? hours[best.start].label + ' - ' + hours[best.end].label : '--',
        score: best.score
      },
      days: days,
      sunrise: (d.sunrise && d.sunrise[0]) ? d.sunrise[0].slice(11, 16) : '--',
      sunset: (d.sunset && d.sunset[0]) ? d.sunset[0].slice(11, 16) : '--'
    };
  }

  global.AirForce = {
    fetchWeather: fetchWeather,
    analyze: analyze,
    clamp: clamp,
    moonPhaseAt: moonPhaseAt,
    gradeOf: gradeOf,
    airProbOf: airProbOf
  };
})(typeof window !== 'undefined' ? window : this);
