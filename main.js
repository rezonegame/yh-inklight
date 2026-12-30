"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __typeError = (msg) => {
  throw TypeError(msg);
};
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
var __accessCheck = (obj, member, msg) => member.has(obj) || __typeError("Cannot " + msg);
var __privateGet = (obj, member, getter) => (__accessCheck(obj, member, "read from private field"), getter ? getter.call(obj) : member.get(obj));
var __privateAdd = (obj, member, value) => member.has(obj) ? __typeError("Cannot add the same private member more than once") : member instanceof WeakSet ? member.add(obj) : member.set(obj, value);
var __privateSet = (obj, member, value, setter) => (__accessCheck(obj, member, "write to private field"), setter ? setter.call(obj, value) : member.set(obj, value), value);
var __privateMethod = (obj, member, method) => (__accessCheck(obj, member, "access private method"), method);
var __privateWrapper = (obj, member, setter, getter) => ({
  set _(value) {
    __privateSet(obj, member, value, setter);
  },
  get _() {
    return __privateGet(obj, member, getter);
  }
});

// node_modules/foliate-js/epubcfi.js
var findIndices, splitAt, concatArrays, isNumber, isCFI, escapeCFI, wrap, unwrap, lift, joinIndir, tokenizer, findTokens, parser, parserIndir, parse, partToString, toInnerString, toString, collapse, buildRange, isTextNode, isElementNode, getChildNodes, indexChildNodes, partsToNode, nodeToParts, fromRange, toRange, fromElements, toElement, fake;
var init_epubcfi = __esm({
  "node_modules/foliate-js/epubcfi.js"() {
    findIndices = (arr, f3) => arr.map((x3, i3, a3) => f3(x3, i3, a3) ? i3 : null).filter((x3) => x3 != null);
    splitAt = (arr, is) => [-1, ...is, arr.length].reduce(({ xs, a: a3 }, b3) => ({ xs: xs?.concat([arr.slice(a3 + 1, b3)]) ?? [], a: b3 }), {}).xs;
    concatArrays = (a3, b3) => a3.slice(0, -1).concat([a3[a3.length - 1].concat(b3[0])]).concat(b3.slice(1));
    isNumber = /\d/;
    isCFI = /^epubcfi\((.*)\)$/;
    escapeCFI = (str) => str.replace(/[\^[\](),;=]/g, "^$&");
    wrap = (x3) => isCFI.test(x3) ? x3 : `epubcfi(${x3})`;
    unwrap = (x3) => x3.match(isCFI)?.[1] ?? x3;
    lift = (f3) => (...xs) => `epubcfi(${f3(...xs.map((x3) => x3.match(isCFI)?.[1] ?? x3))})`;
    joinIndir = lift((...xs) => xs.join("!"));
    tokenizer = (str) => {
      const tokens = [];
      let state, escape, value = "";
      const push = (x3) => (tokens.push(x3), state = null, value = "");
      const cat = (x3) => (value += x3, escape = false);
      for (const char of Array.from(str.trim()).concat("")) {
        if (char === "^" && !escape) {
          escape = true;
          continue;
        }
        if (state === "!") push(["!"]);
        else if (state === ",") push([","]);
        else if (state === "/" || state === ":") {
          if (isNumber.test(char)) {
            cat(char);
            continue;
          } else push([state, parseInt(value)]);
        } else if (state === "~") {
          if (isNumber.test(char) || char === ".") {
            cat(char);
            continue;
          } else push(["~", parseFloat(value)]);
        } else if (state === "@") {
          if (char === ":") {
            push(["@", parseFloat(value)]);
            state = "@";
            continue;
          }
          if (isNumber.test(char) || char === ".") {
            cat(char);
            continue;
          } else push(["@", parseFloat(value)]);
        } else if (state === "[") {
          if (char === ";" && !escape) {
            push(["[", value]);
            state = ";";
          } else if (char === "," && !escape) {
            push(["[", value]);
            state = "[";
          } else if (char === "]" && !escape) push(["[", value]);
          else cat(char);
          continue;
        } else if (state?.startsWith(";")) {
          if (char === "=" && !escape) {
            state = `;${value}`;
            value = "";
          } else if (char === ";" && !escape) {
            push([state, value]);
            state = ";";
          } else if (char === "]" && !escape) push([state, value]);
          else cat(char);
          continue;
        }
        if (char === "/" || char === ":" || char === "~" || char === "@" || char === "[" || char === "!" || char === ",") state = char;
      }
      return tokens;
    };
    findTokens = (tokens, x3) => findIndices(tokens, ([t3]) => t3 === x3);
    parser = (tokens) => {
      const parts = [];
      let state;
      for (const [type, val] of tokens) {
        if (type === "/") parts.push({ index: val });
        else {
          const last = parts[parts.length - 1];
          if (type === ":") last.offset = val;
          else if (type === "~") last.temporal = val;
          else if (type === "@") last.spatial = (last.spatial ?? []).concat(val);
          else if (type === ";s") last.side = val;
          else if (type === "[") {
            if (state === "/" && val) last.id = val;
            else {
              last.text = (last.text ?? []).concat(val);
              continue;
            }
          }
        }
        state = type;
      }
      return parts;
    };
    parserIndir = (tokens) => splitAt(tokens, findTokens(tokens, "!")).map(parser);
    parse = (cfi) => {
      const tokens = tokenizer(unwrap(cfi));
      const commas = findTokens(tokens, ",");
      if (!commas.length) return parserIndir(tokens);
      const [parent, start, end] = splitAt(tokens, commas).map(parserIndir);
      return { parent, start, end };
    };
    partToString = ({ index, id, offset: offset2, temporal, spatial, text: text2, side }) => {
      const param = side ? `;s=${side}` : "";
      return `/${index}` + (id ? `[${escapeCFI(id)}${param}]` : "") + (offset2 != null && index % 2 ? `:${offset2}` : "") + (temporal ? `~${temporal}` : "") + (spatial ? `@${spatial.join(":")}` : "") + (text2 || !id && side ? "[" + (text2?.map(escapeCFI)?.join(",") ?? "") + param + "]" : "");
    };
    toInnerString = (parsed) => parsed.parent ? [parsed.parent, parsed.start, parsed.end].map(toInnerString).join(",") : parsed.map((parts) => parts.map(partToString).join("")).join("!");
    toString = (parsed) => wrap(toInnerString(parsed));
    collapse = (x3, toEnd) => typeof x3 === "string" ? toString(collapse(parse(x3), toEnd)) : x3.parent ? concatArrays(x3.parent, x3[toEnd ? "end" : "start"]) : x3;
    buildRange = (from, to) => {
      if (typeof from === "string") from = parse(from);
      if (typeof to === "string") to = parse(to);
      from = collapse(from);
      to = collapse(to, true);
      const localFrom = from[from.length - 1], localTo = to[to.length - 1];
      const localParent = [], localStart = [], localEnd = [];
      let pushToParent = true;
      const len = Math.max(localFrom.length, localTo.length);
      for (let i3 = 0; i3 < len; i3++) {
        const a3 = localFrom[i3], b3 = localTo[i3];
        pushToParent && (pushToParent = a3?.index === b3?.index && !a3?.offset && !b3?.offset);
        if (pushToParent) localParent.push(a3);
        else {
          if (a3) localStart.push(a3);
          if (b3) localEnd.push(b3);
        }
      }
      const parent = from.slice(0, -1).concat([localParent]);
      return toString({ parent, start: [localStart], end: [localEnd] });
    };
    isTextNode = ({ nodeType }) => nodeType === 3 || nodeType === 4;
    isElementNode = ({ nodeType }) => nodeType === 1;
    getChildNodes = (node, filter3) => {
      const nodes = Array.from(node.childNodes).filter((node2) => isTextNode(node2) || isElementNode(node2));
      return filter3 ? nodes.map((node2) => {
        const accept = filter3(node2);
        if (accept === NodeFilter.FILTER_REJECT) return null;
        else if (accept === NodeFilter.FILTER_SKIP) return getChildNodes(node2, filter3);
        else return node2;
      }).flat().filter((x3) => x3) : nodes;
    };
    indexChildNodes = (node, filter3) => {
      const nodes = getChildNodes(node, filter3).reduce((arr, node2) => {
        let last = arr[arr.length - 1];
        if (!last) arr.push(node2);
        else if (isTextNode(node2)) {
          if (Array.isArray(last)) last.push(node2);
          else if (isTextNode(last)) arr[arr.length - 1] = [last, node2];
          else arr.push(node2);
        } else {
          if (isElementNode(last)) arr.push(null, node2);
          else arr.push(node2);
        }
        return arr;
      }, []);
      if (isElementNode(nodes[0])) nodes.unshift("first");
      if (isElementNode(nodes[nodes.length - 1])) nodes.push("last");
      nodes.unshift("before");
      nodes.push("after");
      return nodes;
    };
    partsToNode = (node, parts, filter3) => {
      const { id } = parts[parts.length - 1];
      if (id) {
        const el = node.ownerDocument.getElementById(id);
        if (el) return { node: el, offset: 0 };
      }
      for (const { index } of parts) {
        const newNode = node ? indexChildNodes(node, filter3)[index] : null;
        if (newNode === "first") return { node: node.firstChild ?? node };
        if (newNode === "last") return { node: node.lastChild ?? node };
        if (newNode === "before") return { node, before: true };
        if (newNode === "after") return { node, after: true };
        node = newNode;
      }
      const { offset: offset2 } = parts[parts.length - 1];
      if (!Array.isArray(node)) return { node, offset: offset2 };
      let sum = 0;
      for (const n3 of node) {
        const { length } = n3.nodeValue;
        if (sum + length >= offset2) return { node: n3, offset: offset2 - sum };
        sum += length;
      }
    };
    nodeToParts = (node, offset2, filter3) => {
      const { parentNode, id } = node;
      const indexed = indexChildNodes(parentNode, filter3);
      const index = indexed.findIndex((x3) => Array.isArray(x3) ? x3.some((x4) => x4 === node) : x3 === node);
      const chunk = indexed[index];
      if (Array.isArray(chunk)) {
        let sum = 0;
        for (const x3 of chunk) {
          if (x3 === node) {
            sum += offset2;
            break;
          } else sum += x3.nodeValue.length;
        }
        offset2 = sum;
      }
      const part = { id, index, offset: offset2 };
      return (parentNode !== node.ownerDocument.documentElement ? nodeToParts(parentNode, null, filter3).concat(part) : [part]).filter((x3) => x3.index !== -1);
    };
    fromRange = (range, filter3) => {
      const { startContainer, startOffset, endContainer, endOffset } = range;
      const start = nodeToParts(startContainer, startOffset, filter3);
      if (range.collapsed) return toString([start]);
      const end = nodeToParts(endContainer, endOffset, filter3);
      return buildRange([start], [end]);
    };
    toRange = (doc, parts, filter3) => {
      const startParts = collapse(parts);
      const endParts = collapse(parts, true);
      const root = doc.documentElement;
      const start = partsToNode(root, startParts[0], filter3);
      const end = partsToNode(root, endParts[0], filter3);
      const range = doc.createRange();
      if (start.before) range.setStartBefore(start.node);
      else if (start.after) range.setStartAfter(start.node);
      else range.setStart(start.node, start.offset);
      if (end.before) range.setEndBefore(end.node);
      else if (end.after) range.setEndAfter(end.node);
      else range.setEnd(end.node, end.offset);
      return range;
    };
    fromElements = (elements) => {
      const results = [];
      const { parentNode } = elements[0];
      const parts = nodeToParts(parentNode);
      for (const [index, node] of indexChildNodes(parentNode).entries()) {
        const el = elements[results.length];
        if (node === el)
          results.push(toString([parts.concat({ id: el.id, index })]));
      }
      return results;
    };
    toElement = (doc, parts) => partsToNode(doc.documentElement, collapse(parts)).node;
    fake = {
      fromIndex: (index) => wrap(`/6/${(index + 1) * 2}`),
      toIndex: (parts) => parts?.at(-1).index / 2 - 1
    };
  }
});

// node_modules/foliate-js/progress.js
var assignIDs, flatten, TOCProgress, _SectionProgress_instances, getSectionFractions_fn, SectionProgress;
var init_progress = __esm({
  "node_modules/foliate-js/progress.js"() {
    assignIDs = (toc) => {
      let id = 0;
      const assignID = (item) => {
        item.id = id++;
        if (item.subitems) for (const subitem of item.subitems) assignID(subitem);
      };
      for (const item of toc) assignID(item);
      return toc;
    };
    flatten = (items) => items.map((item) => item.subitems?.length ? [item, flatten(item.subitems)].flat() : item).flat();
    TOCProgress = class {
      async init({ toc, ids, splitHref, getFragment }) {
        assignIDs(toc);
        const items = flatten(toc);
        const grouped = /* @__PURE__ */ new Map();
        for (const [i3, item] of items.entries()) {
          const [id, fragment] = await splitHref(item?.href) ?? [];
          const value = { fragment, item };
          if (grouped.has(id)) grouped.get(id).items.push(value);
          else grouped.set(id, { prev: items[i3 - 1], items: [value] });
        }
        const map = /* @__PURE__ */ new Map();
        for (const [i3, id] of ids.entries()) {
          if (grouped.has(id)) map.set(id, grouped.get(id));
          else map.set(id, map.get(ids[i3 - 1]));
        }
        this.ids = ids;
        this.map = map;
        this.getFragment = getFragment;
      }
      getProgress(index, range) {
        if (!this.ids) return;
        const id = this.ids[index];
        const obj = this.map.get(id);
        if (!obj) return null;
        const { prev, items } = obj;
        if (!items) return prev;
        if (!range || items.length === 1 && !items[0].fragment) return items[0].item;
        const doc = range.startContainer.getRootNode();
        for (const [i3, { fragment }] of items.entries()) {
          const el = this.getFragment(doc, fragment);
          if (!el) continue;
          if (range.comparePoint(el, 0) > 0)
            return items[i3 - 1]?.item ?? prev;
        }
        return items[items.length - 1].item;
      }
    };
    SectionProgress = class {
      constructor(sections, sizePerLoc, sizePerTimeUnit) {
        __privateAdd(this, _SectionProgress_instances);
        this.sizes = sections.map((s3) => s3.linear != "no" && s3.size > 0 ? s3.size : 0);
        this.sizePerLoc = sizePerLoc;
        this.sizePerTimeUnit = sizePerTimeUnit;
        this.sizeTotal = this.sizes.reduce((a3, b3) => a3 + b3, 0);
        this.sectionFractions = __privateMethod(this, _SectionProgress_instances, getSectionFractions_fn).call(this);
      }
      // get progress given index of and fractions within a section
      getProgress(index, fractionInSection, pageFraction = 0) {
        const { sizes, sizePerLoc, sizePerTimeUnit, sizeTotal } = this;
        const sizeInSection = sizes[index] ?? 0;
        const sizeBefore = sizes.slice(0, index).reduce((a3, b3) => a3 + b3, 0);
        const size = sizeBefore + fractionInSection * sizeInSection;
        const nextSize = size + pageFraction * sizeInSection;
        const remainingTotal = sizeTotal - size;
        const remainingSection = (1 - fractionInSection) * sizeInSection;
        return {
          fraction: nextSize / sizeTotal,
          section: {
            current: index,
            total: sizes.length
          },
          location: {
            current: Math.floor(size / sizePerLoc),
            next: Math.floor(nextSize / sizePerLoc),
            total: Math.ceil(sizeTotal / sizePerLoc)
          },
          time: {
            section: remainingSection / sizePerTimeUnit,
            total: remainingTotal / sizePerTimeUnit
          }
        };
      }
      // the inverse of `getProgress`
      // get index of and fraction in section based on total fraction
      getSection(fraction) {
        if (fraction <= 0) return [0, 0];
        if (fraction >= 1) return [this.sizes.length - 1, 1];
        fraction = fraction + Number.EPSILON;
        const { sizeTotal } = this;
        let index = this.sectionFractions.findIndex((x3) => x3 > fraction) - 1;
        if (index < 0) return [0, 0];
        while (!this.sizes[index]) index++;
        const fractionInSection = (fraction - this.sectionFractions[index]) / (this.sizes[index] / sizeTotal);
        return [index, fractionInSection];
      }
    };
    _SectionProgress_instances = new WeakSet();
    getSectionFractions_fn = function() {
      const { sizeTotal } = this;
      const results = [0];
      let sum = 0;
      for (const size of this.sizes) results.push((sum += size) / sizeTotal);
      return results;
    };
  }
});

// node_modules/foliate-js/overlayer.js
var createSVGElement, _svg, _map, _doc, _Overlayer_instances, zoom_get, splitRangeByParagraph_fn, Overlayer;
var init_overlayer = __esm({
  "node_modules/foliate-js/overlayer.js"() {
    createSVGElement = (tag) => document.createElementNS("http://www.w3.org/2000/svg", tag);
    Overlayer = class {
      constructor(doc) {
        __privateAdd(this, _Overlayer_instances);
        __privateAdd(this, _svg, createSVGElement("svg"));
        __privateAdd(this, _map, /* @__PURE__ */ new Map());
        __privateAdd(this, _doc, null);
        __privateSet(this, _doc, doc);
        Object.assign(__privateGet(this, _svg).style, {
          position: "absolute",
          top: "0",
          left: "0",
          width: "100%",
          height: "100%",
          pointerEvents: "none"
        });
      }
      get element() {
        return __privateGet(this, _svg);
      }
      add(key, range, draw, options) {
        if (__privateGet(this, _map).has(key)) this.remove(key);
        if (typeof range === "function") range = range(__privateGet(this, _svg).getRootNode());
        const zoom = __privateGet(this, _Overlayer_instances, zoom_get);
        let rects = [];
        __privateMethod(this, _Overlayer_instances, splitRangeByParagraph_fn).call(this, range).forEach((pRange) => {
          const pRects = Array.from(pRange.getClientRects()).map((rect) => ({
            left: rect.left * zoom,
            top: rect.top * zoom,
            right: rect.right * zoom,
            bottom: rect.bottom * zoom,
            width: rect.width * zoom,
            height: rect.height * zoom
          }));
          rects = rects.concat(pRects);
        });
        const element = draw(rects, options);
        __privateGet(this, _svg).append(element);
        __privateGet(this, _map).set(key, { range, draw, options, element, rects });
      }
      remove(key) {
        if (!__privateGet(this, _map).has(key)) return;
        __privateGet(this, _svg).removeChild(__privateGet(this, _map).get(key).element);
        __privateGet(this, _map).delete(key);
      }
      redraw() {
        for (const obj of __privateGet(this, _map).values()) {
          const { range, draw, options, element } = obj;
          __privateGet(this, _svg).removeChild(element);
          const zoom = __privateGet(this, _Overlayer_instances, zoom_get);
          let rects = [];
          __privateMethod(this, _Overlayer_instances, splitRangeByParagraph_fn).call(this, range).forEach((pRange) => {
            const pRects = Array.from(pRange.getClientRects()).map((rect) => ({
              left: rect.left * zoom,
              top: rect.top * zoom,
              right: rect.right * zoom,
              bottom: rect.bottom * zoom,
              width: rect.width * zoom,
              height: rect.height * zoom
            }));
            rects = rects.concat(pRects);
          });
          const el = draw(rects, options);
          __privateGet(this, _svg).append(el);
          obj.element = el;
          obj.rects = rects;
        }
      }
      hitTest({ x: x3, y: y3 }) {
        const arr = Array.from(__privateGet(this, _map).entries());
        for (let i3 = arr.length - 1; i3 >= 0; i3--) {
          const [key, obj] = arr[i3];
          for (const { left, top, right, bottom } of obj.rects)
            if (top <= y3 && left <= x3 && bottom > y3 && right > x3)
              return [key, obj.range];
        }
        return [];
      }
      static underline(rects, options = {}) {
        const { color = "red", width: strokeWidth = 2, padding = 0, writingMode } = options;
        const g3 = createSVGElement("g");
        g3.setAttribute("fill", color);
        if (writingMode === "vertical-rl" || writingMode === "vertical-lr")
          for (const { right, top, height } of rects) {
            const el = createSVGElement("rect");
            el.setAttribute("x", right - strokeWidth / 2 + padding);
            el.setAttribute("y", top);
            el.setAttribute("height", height);
            el.setAttribute("width", strokeWidth);
            g3.append(el);
          }
        else for (const { left, bottom, width } of rects) {
          const el = createSVGElement("rect");
          el.setAttribute("x", left);
          el.setAttribute("y", bottom - strokeWidth / 2 + padding);
          el.setAttribute("height", strokeWidth);
          el.setAttribute("width", width);
          g3.append(el);
        }
        return g3;
      }
      static strikethrough(rects, options = {}) {
        const { color = "red", width: strokeWidth = 2, writingMode } = options;
        const g3 = createSVGElement("g");
        g3.setAttribute("fill", color);
        if (writingMode === "vertical-rl" || writingMode === "vertical-lr")
          for (const { right, left, top, height } of rects) {
            const el = createSVGElement("rect");
            el.setAttribute("x", (right + left) / 2);
            el.setAttribute("y", top);
            el.setAttribute("height", height);
            el.setAttribute("width", strokeWidth);
            g3.append(el);
          }
        else for (const { left, top, bottom, width } of rects) {
          const el = createSVGElement("rect");
          el.setAttribute("x", left);
          el.setAttribute("y", (top + bottom) / 2);
          el.setAttribute("height", strokeWidth);
          el.setAttribute("width", width);
          g3.append(el);
        }
        return g3;
      }
      static squiggly(rects, options = {}) {
        const { color = "red", width: strokeWidth = 2, padding = 0, writingMode } = options;
        const g3 = createSVGElement("g");
        g3.setAttribute("fill", "none");
        g3.setAttribute("stroke", color);
        g3.setAttribute("stroke-width", strokeWidth);
        const block = strokeWidth * 1.5;
        if (writingMode === "vertical-rl" || writingMode === "vertical-lr")
          for (const { right, top, height } of rects) {
            const el = createSVGElement("path");
            const n3 = Math.round(height / block / 1.5);
            const inline = height / n3;
            const ls = Array.from(
              { length: n3 },
              (_2, i3) => `l${i3 % 2 ? -block : block} ${inline}`
            ).join("");
            el.setAttribute("d", `M${right - strokeWidth / 2 + padding} ${top}${ls}`);
            g3.append(el);
          }
        else for (const { left, bottom, width } of rects) {
          const el = createSVGElement("path");
          const n3 = Math.round(width / block / 1.5);
          const inline = width / n3;
          const ls = Array.from(
            { length: n3 },
            (_2, i3) => `l${inline} ${i3 % 2 ? block : -block}`
          ).join("");
          el.setAttribute("d", `M${left} ${bottom + strokeWidth / 2 + padding}${ls}`);
          g3.append(el);
        }
        return g3;
      }
      static highlight(rects, options = {}) {
        const { color = "red", padding = 0 } = options;
        const g3 = createSVGElement("g");
        g3.setAttribute("fill", color);
        g3.style.opacity = "var(--overlayer-highlight-opacity, .3)";
        g3.style.mixBlendMode = "var(--overlayer-highlight-blend-mode, normal)";
        for (const { left, top, height, width } of rects) {
          const el = createSVGElement("rect");
          el.setAttribute("x", left - padding);
          el.setAttribute("y", top - padding);
          el.setAttribute("height", height + padding * 2);
          el.setAttribute("width", width + padding * 2);
          g3.append(el);
        }
        return g3;
      }
      static outline(rects, options = {}) {
        const { color = "red", width: strokeWidth = 3, padding = 0, radius = 3 } = options;
        const g3 = createSVGElement("g");
        g3.setAttribute("fill", "none");
        g3.setAttribute("stroke", color);
        g3.setAttribute("stroke-width", strokeWidth);
        for (const { left, top, height, width } of rects) {
          const el = createSVGElement("rect");
          el.setAttribute("x", left - padding);
          el.setAttribute("y", top - padding);
          el.setAttribute("height", height + padding * 2);
          el.setAttribute("width", width + padding * 2);
          el.setAttribute("rx", radius);
          g3.append(el);
        }
        return g3;
      }
      // make an exact copy of an image in the overlay
      // one can then apply filters to the entire element, without affecting them;
      // it's a bit silly and probably better to just invert images twice
      // (though the color will be off in that case if you do heu-rotate)
      static copyImage([rect], options = {}) {
        const { src } = options;
        const image = createSVGElement("image");
        const { left, top, height, width } = rect;
        image.setAttribute("href", src);
        image.setAttribute("x", left);
        image.setAttribute("y", top);
        image.setAttribute("height", height);
        image.setAttribute("width", width);
        return image;
      }
    };
    _svg = new WeakMap();
    _map = new WeakMap();
    _doc = new WeakMap();
    _Overlayer_instances = new WeakSet();
    zoom_get = function() {
      if (/^((?!chrome|android).)*AppleWebKit/i.test(navigator.userAgent) && !window.chrome) {
        return window.getComputedStyle(__privateGet(this, _doc).body).zoom || 1;
      }
      return 1;
    };
    splitRangeByParagraph_fn = function(range) {
      const ancestor = range.commonAncestorContainer;
      const paragraphs = Array.from(ancestor.querySelectorAll?.("p") || []);
      if (paragraphs.length === 0) return [range];
      const splitRanges = [];
      paragraphs.forEach((p3) => {
        const pRange = document.createRange();
        if (range.intersectsNode(p3)) {
          pRange.selectNodeContents(p3);
          if (pRange.compareBoundaryPoints(Range.START_TO_START, range) < 0) {
            pRange.setStart(range.startContainer, range.startOffset);
          }
          if (pRange.compareBoundaryPoints(Range.END_TO_END, range) > 0) {
            pRange.setEnd(range.endContainer, range.endOffset);
          }
          splitRanges.push(pRange);
        }
      });
      return splitRanges;
    };
  }
});

// node_modules/foliate-js/text-walker.js
var walkRange, walkDocument, filter, acceptNode, textWalker;
var init_text_walker = __esm({
  "node_modules/foliate-js/text-walker.js"() {
    walkRange = (range, walker) => {
      const nodes = [];
      for (let node = walker.currentNode; node; node = walker.nextNode()) {
        const compare = range.comparePoint(node, 0);
        if (compare === 0) nodes.push(node);
        else if (compare > 0) break;
      }
      return nodes;
    };
    walkDocument = (_2, walker) => {
      const nodes = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode())
        nodes.push(node);
      return nodes;
    };
    filter = NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_CDATA_SECTION;
    acceptNode = (node) => {
      if (node.nodeType === 1) {
        const name = node.tagName.toLowerCase();
        if (name === "script" || name === "style") return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_SKIP;
      }
      return NodeFilter.FILTER_ACCEPT;
    };
    textWalker = function* (x3, func) {
      const root = x3.commonAncestorContainer ?? x3.body ?? x3;
      const walker = document.createTreeWalker(root, filter, { acceptNode });
      const walk = x3.commonAncestorContainer ? walkRange : walkDocument;
      const nodes = walk(x3, walker);
      const strs = nodes.map((node) => node.nodeValue ?? "");
      const makeRange2 = (startIndex, startOffset, endIndex, endOffset) => {
        const range = document.createRange();
        range.setStart(nodes[startIndex], startOffset);
        range.setEnd(nodes[endIndex], endOffset);
        return range;
      };
      for (const match of func(strs, makeRange2)) yield match;
    };
  }
});

// node_modules/foliate-js/vendor/zip.js
var zip_exports = {};
__export(zip_exports, {
  BlobReader: () => ut,
  BlobWriter: () => dt,
  TextWriter: () => ft,
  ZipReader: () => Ht,
  configure: () => T
});
function d() {
  let e3, i3, r3, a3, d2, f3;
  function h3(e4, i4, s3, o3, l3, c2, h4, _3, w2, b3, p3) {
    let m3, g3, y3, x3, k3, v3, S2, z3, A3, U3, D2, E3, F2, T3, O2;
    U3 = 0, k3 = s3;
    do {
      r3[e4[i4 + U3]]++, U3++, k3--;
    } while (0 !== k3);
    if (r3[0] == s3) return h4[0] = -1, _3[0] = 0, 0;
    for (z3 = _3[0], v3 = 1; v3 <= u && 0 === r3[v3]; v3++) ;
    for (S2 = v3, z3 < v3 && (z3 = v3), k3 = u; 0 !== k3 && 0 === r3[k3]; k3--) ;
    for (y3 = k3, z3 > k3 && (z3 = k3), _3[0] = z3, T3 = 1 << v3; v3 < k3; v3++, T3 <<= 1) if ((T3 -= r3[v3]) < 0) return t;
    if ((T3 -= r3[k3]) < 0) return t;
    for (r3[k3] += T3, f3[1] = v3 = 0, U3 = 1, F2 = 2; 0 != --k3; ) f3[F2] = v3 += r3[U3], F2++, U3++;
    k3 = 0, U3 = 0;
    do {
      0 !== (v3 = e4[i4 + U3]) && (p3[f3[v3]++] = k3), U3++;
    } while (++k3 < s3);
    for (s3 = f3[y3], f3[0] = k3 = 0, U3 = 0, x3 = -1, E3 = -z3, d2[0] = 0, D2 = 0, O2 = 0; S2 <= y3; S2++) for (m3 = r3[S2]; 0 != m3--; ) {
      for (; S2 > E3 + z3; ) {
        if (x3++, E3 += z3, O2 = y3 - E3, O2 = O2 > z3 ? z3 : O2, (g3 = 1 << (v3 = S2 - E3)) > m3 + 1 && (g3 -= m3 + 1, F2 = S2, v3 < O2)) for (; ++v3 < O2 && !((g3 <<= 1) <= r3[++F2]); ) g3 -= r3[F2];
        if (O2 = 1 << v3, b3[0] + O2 > 1440) return t;
        d2[x3] = D2 = b3[0], b3[0] += O2, 0 !== x3 ? (f3[x3] = k3, a3[0] = v3, a3[1] = z3, v3 = k3 >>> E3 - z3, a3[2] = D2 - d2[x3 - 1] - v3, w2.set(a3, 3 * (d2[x3 - 1] + v3))) : h4[0] = D2;
      }
      for (a3[1] = S2 - E3, U3 >= s3 ? a3[0] = 192 : p3[U3] < o3 ? (a3[0] = p3[U3] < 256 ? 0 : 96, a3[2] = p3[U3++]) : (a3[0] = c2[p3[U3] - o3] + 16 + 64, a3[2] = l3[p3[U3++] - o3]), g3 = 1 << S2 - E3, v3 = k3 >>> E3; v3 < O2; v3 += g3) w2.set(a3, 3 * (D2 + v3));
      for (v3 = 1 << S2 - 1; k3 & v3; v3 >>>= 1) k3 ^= v3;
      for (k3 ^= v3, A3 = (1 << E3) - 1; (k3 & A3) != f3[x3]; ) x3--, E3 -= z3, A3 = (1 << E3) - 1;
    }
    return 0 !== T3 && 1 != y3 ? n : 0;
  }
  function _2(t3) {
    let n3;
    for (e3 || (e3 = [], i3 = [], r3 = new Int32Array(16), a3 = [], d2 = new Int32Array(u), f3 = new Int32Array(16)), i3.length < t3 && (i3 = []), n3 = 0; n3 < t3; n3++) i3[n3] = 0;
    for (n3 = 0; n3 < 16; n3++) r3[n3] = 0;
    for (n3 = 0; n3 < 3; n3++) a3[n3] = 0;
    d2.set(r3.subarray(0, u), 0), f3.set(r3.subarray(0, 16), 0);
  }
  this.inflate_trees_bits = function(r4, a4, s3, o3, l3) {
    let c2;
    return _2(19), e3[0] = 0, c2 = h3(r4, 0, 19, 19, null, null, s3, a4, o3, e3, i3), c2 == t ? l3.msg = "oversubscribed dynamic bit lengths tree" : c2 != n && 0 !== a4[0] || (l3.msg = "incomplete dynamic bit lengths tree", c2 = t), c2;
  }, this.inflate_trees_dynamic = function(r4, a4, u2, d3, f4, w2, b3, p3, m3) {
    let g3;
    return _2(288), e3[0] = 0, g3 = h3(u2, 0, r4, 257, s, o, w2, d3, p3, e3, i3), 0 != g3 || 0 === d3[0] ? (g3 == t ? m3.msg = "oversubscribed literal/length tree" : -4 != g3 && (m3.msg = "incomplete literal/length tree", g3 = t), g3) : (_2(288), g3 = h3(u2, r4, a4, 0, l, c, b3, f4, p3, e3, i3), 0 != g3 || 0 === f4[0] && r4 > 257 ? (g3 == t ? m3.msg = "oversubscribed distance tree" : g3 == n ? (m3.msg = "incomplete distance tree", g3 = t) : -4 != g3 && (m3.msg = "empty distance tree with lengths", g3 = t), g3) : 0);
  };
}
function f() {
  const n3 = this;
  let r3, a3, s3, o3, l3 = 0, c2 = 0, u2 = 0, d2 = 0, f3 = 0, h3 = 0, _2 = 0, w2 = 0, b3 = 0, p3 = 0;
  function m3(e3, n4, r4, a4, s4, o4, l4, c3) {
    let u3, d3, f4, h4, _3, w3, b4, p4, m4, g3, y3, x3, k3, v3, S2, z3;
    b4 = c3.next_in_index, p4 = c3.avail_in, _3 = l4.bitb, w3 = l4.bitk, m4 = l4.write, g3 = m4 < l4.read ? l4.read - m4 - 1 : l4.end - m4, y3 = i[e3], x3 = i[n4];
    do {
      for (; w3 < 20; ) p4--, _3 |= (255 & c3.read_byte(b4++)) << w3, w3 += 8;
      if (u3 = _3 & y3, d3 = r4, f4 = a4, z3 = 3 * (f4 + u3), 0 !== (h4 = d3[z3])) for (; ; ) {
        if (_3 >>= d3[z3 + 1], w3 -= d3[z3 + 1], 16 & h4) {
          for (h4 &= 15, k3 = d3[z3 + 2] + (_3 & i[h4]), _3 >>= h4, w3 -= h4; w3 < 15; ) p4--, _3 |= (255 & c3.read_byte(b4++)) << w3, w3 += 8;
          for (u3 = _3 & x3, d3 = s4, f4 = o4, z3 = 3 * (f4 + u3), h4 = d3[z3]; ; ) {
            if (_3 >>= d3[z3 + 1], w3 -= d3[z3 + 1], 16 & h4) {
              for (h4 &= 15; w3 < h4; ) p4--, _3 |= (255 & c3.read_byte(b4++)) << w3, w3 += 8;
              if (v3 = d3[z3 + 2] + (_3 & i[h4]), _3 >>= h4, w3 -= h4, g3 -= k3, m4 >= v3) S2 = m4 - v3, m4 - S2 > 0 && 2 > m4 - S2 ? (l4.win[m4++] = l4.win[S2++], l4.win[m4++] = l4.win[S2++], k3 -= 2) : (l4.win.set(l4.win.subarray(S2, S2 + 2), m4), m4 += 2, S2 += 2, k3 -= 2);
              else {
                S2 = m4 - v3;
                do {
                  S2 += l4.end;
                } while (S2 < 0);
                if (h4 = l4.end - S2, k3 > h4) {
                  if (k3 -= h4, m4 - S2 > 0 && h4 > m4 - S2) do {
                    l4.win[m4++] = l4.win[S2++];
                  } while (0 != --h4);
                  else l4.win.set(l4.win.subarray(S2, S2 + h4), m4), m4 += h4, S2 += h4, h4 = 0;
                  S2 = 0;
                }
              }
              if (m4 - S2 > 0 && k3 > m4 - S2) do {
                l4.win[m4++] = l4.win[S2++];
              } while (0 != --k3);
              else l4.win.set(l4.win.subarray(S2, S2 + k3), m4), m4 += k3, S2 += k3, k3 = 0;
              break;
            }
            if (64 & h4) return c3.msg = "invalid distance code", k3 = c3.avail_in - p4, k3 = w3 >> 3 < k3 ? w3 >> 3 : k3, p4 += k3, b4 -= k3, w3 -= k3 << 3, l4.bitb = _3, l4.bitk = w3, c3.avail_in = p4, c3.total_in += b4 - c3.next_in_index, c3.next_in_index = b4, l4.write = m4, t;
            u3 += d3[z3 + 2], u3 += _3 & i[h4], z3 = 3 * (f4 + u3), h4 = d3[z3];
          }
          break;
        }
        if (64 & h4) return 32 & h4 ? (k3 = c3.avail_in - p4, k3 = w3 >> 3 < k3 ? w3 >> 3 : k3, p4 += k3, b4 -= k3, w3 -= k3 << 3, l4.bitb = _3, l4.bitk = w3, c3.avail_in = p4, c3.total_in += b4 - c3.next_in_index, c3.next_in_index = b4, l4.write = m4, 1) : (c3.msg = "invalid literal/length code", k3 = c3.avail_in - p4, k3 = w3 >> 3 < k3 ? w3 >> 3 : k3, p4 += k3, b4 -= k3, w3 -= k3 << 3, l4.bitb = _3, l4.bitk = w3, c3.avail_in = p4, c3.total_in += b4 - c3.next_in_index, c3.next_in_index = b4, l4.write = m4, t);
        if (u3 += d3[z3 + 2], u3 += _3 & i[h4], z3 = 3 * (f4 + u3), 0 === (h4 = d3[z3])) {
          _3 >>= d3[z3 + 1], w3 -= d3[z3 + 1], l4.win[m4++] = d3[z3 + 2], g3--;
          break;
        }
      }
      else _3 >>= d3[z3 + 1], w3 -= d3[z3 + 1], l4.win[m4++] = d3[z3 + 2], g3--;
    } while (g3 >= 258 && p4 >= 10);
    return k3 = c3.avail_in - p4, k3 = w3 >> 3 < k3 ? w3 >> 3 : k3, p4 += k3, b4 -= k3, w3 -= k3 << 3, l4.bitb = _3, l4.bitk = w3, c3.avail_in = p4, c3.total_in += b4 - c3.next_in_index, c3.next_in_index = b4, l4.write = m4, 0;
  }
  n3.init = function(e3, t3, n4, i3, l4, c3) {
    r3 = 0, _2 = e3, w2 = t3, s3 = n4, b3 = i3, o3 = l4, p3 = c3, a3 = null;
  }, n3.proc = function(n4, g3, y3) {
    let x3, k3, v3, S2, z3, A3, U3, D2 = 0, E3 = 0, F2 = 0;
    for (F2 = g3.next_in_index, S2 = g3.avail_in, D2 = n4.bitb, E3 = n4.bitk, z3 = n4.write, A3 = z3 < n4.read ? n4.read - z3 - 1 : n4.end - z3; ; ) switch (r3) {
      case 0:
        if (A3 >= 258 && S2 >= 10 && (n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, y3 = m3(_2, w2, s3, b3, o3, p3, n4, g3), F2 = g3.next_in_index, S2 = g3.avail_in, D2 = n4.bitb, E3 = n4.bitk, z3 = n4.write, A3 = z3 < n4.read ? n4.read - z3 - 1 : n4.end - z3, 0 != y3)) {
          r3 = 1 == y3 ? 7 : 9;
          break;
        }
        u2 = _2, a3 = s3, c2 = b3, r3 = 1;
      case 1:
        for (x3 = u2; E3 < x3; ) {
          if (0 === S2) return n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
          y3 = 0, S2--, D2 |= (255 & g3.read_byte(F2++)) << E3, E3 += 8;
        }
        if (k3 = 3 * (c2 + (D2 & i[x3])), D2 >>>= a3[k3 + 1], E3 -= a3[k3 + 1], v3 = a3[k3], 0 === v3) {
          d2 = a3[k3 + 2], r3 = 6;
          break;
        }
        if (16 & v3) {
          f3 = 15 & v3, l3 = a3[k3 + 2], r3 = 2;
          break;
        }
        if (!(64 & v3)) {
          u2 = v3, c2 = k3 / 3 + a3[k3 + 2];
          break;
        }
        if (32 & v3) {
          r3 = 7;
          break;
        }
        return r3 = 9, g3.msg = "invalid literal/length code", y3 = t, n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
      case 2:
        for (x3 = f3; E3 < x3; ) {
          if (0 === S2) return n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
          y3 = 0, S2--, D2 |= (255 & g3.read_byte(F2++)) << E3, E3 += 8;
        }
        l3 += D2 & i[x3], D2 >>= x3, E3 -= x3, u2 = w2, a3 = o3, c2 = p3, r3 = 3;
      case 3:
        for (x3 = u2; E3 < x3; ) {
          if (0 === S2) return n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
          y3 = 0, S2--, D2 |= (255 & g3.read_byte(F2++)) << E3, E3 += 8;
        }
        if (k3 = 3 * (c2 + (D2 & i[x3])), D2 >>= a3[k3 + 1], E3 -= a3[k3 + 1], v3 = a3[k3], 16 & v3) {
          f3 = 15 & v3, h3 = a3[k3 + 2], r3 = 4;
          break;
        }
        if (!(64 & v3)) {
          u2 = v3, c2 = k3 / 3 + a3[k3 + 2];
          break;
        }
        return r3 = 9, g3.msg = "invalid distance code", y3 = t, n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
      case 4:
        for (x3 = f3; E3 < x3; ) {
          if (0 === S2) return n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
          y3 = 0, S2--, D2 |= (255 & g3.read_byte(F2++)) << E3, E3 += 8;
        }
        h3 += D2 & i[x3], D2 >>= x3, E3 -= x3, r3 = 5;
      case 5:
        for (U3 = z3 - h3; U3 < 0; ) U3 += n4.end;
        for (; 0 !== l3; ) {
          if (0 === A3 && (z3 == n4.end && 0 !== n4.read && (z3 = 0, A3 = z3 < n4.read ? n4.read - z3 - 1 : n4.end - z3), 0 === A3 && (n4.write = z3, y3 = n4.inflate_flush(g3, y3), z3 = n4.write, A3 = z3 < n4.read ? n4.read - z3 - 1 : n4.end - z3, z3 == n4.end && 0 !== n4.read && (z3 = 0, A3 = z3 < n4.read ? n4.read - z3 - 1 : n4.end - z3), 0 === A3))) return n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
          n4.win[z3++] = n4.win[U3++], A3--, U3 == n4.end && (U3 = 0), l3--;
        }
        r3 = 0;
        break;
      case 6:
        if (0 === A3 && (z3 == n4.end && 0 !== n4.read && (z3 = 0, A3 = z3 < n4.read ? n4.read - z3 - 1 : n4.end - z3), 0 === A3 && (n4.write = z3, y3 = n4.inflate_flush(g3, y3), z3 = n4.write, A3 = z3 < n4.read ? n4.read - z3 - 1 : n4.end - z3, z3 == n4.end && 0 !== n4.read && (z3 = 0, A3 = z3 < n4.read ? n4.read - z3 - 1 : n4.end - z3), 0 === A3))) return n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
        y3 = 0, n4.win[z3++] = d2, A3--, r3 = 0;
        break;
      case 7:
        if (E3 > 7 && (E3 -= 8, S2++, F2--), n4.write = z3, y3 = n4.inflate_flush(g3, y3), z3 = n4.write, A3 = z3 < n4.read ? n4.read - z3 - 1 : n4.end - z3, n4.read != n4.write) return n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
        r3 = 8;
      case 8:
        return y3 = 1, n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
      case 9:
        return y3 = t, n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
      default:
        return y3 = e, n4.bitb = D2, n4.bitk = E3, g3.avail_in = S2, g3.total_in += F2 - g3.next_in_index, g3.next_in_index = F2, n4.write = z3, n4.inflate_flush(g3, y3);
    }
  }, n3.free = function() {
  };
}
function _(r3, a3) {
  const s3 = this;
  let o3, l3 = 0, c2 = 0, u2 = 0, _2 = 0;
  const w2 = [0], b3 = [0], p3 = new f();
  let m3 = 0, g3 = new Int32Array(4320);
  const y3 = new d();
  s3.bitk = 0, s3.bitb = 0, s3.win = new Uint8Array(a3), s3.end = a3, s3.read = 0, s3.write = 0, s3.reset = function(e3, t3) {
    t3 && (t3[0] = 0), 6 == l3 && p3.free(e3), l3 = 0, s3.bitk = 0, s3.bitb = 0, s3.read = s3.write = 0;
  }, s3.reset(r3, null), s3.inflate_flush = function(e3, t3) {
    let i3, r4, a4;
    return r4 = e3.next_out_index, a4 = s3.read, i3 = (a4 <= s3.write ? s3.write : s3.end) - a4, i3 > e3.avail_out && (i3 = e3.avail_out), 0 !== i3 && t3 == n && (t3 = 0), e3.avail_out -= i3, e3.total_out += i3, e3.next_out.set(s3.win.subarray(a4, a4 + i3), r4), r4 += i3, a4 += i3, a4 == s3.end && (a4 = 0, s3.write == s3.end && (s3.write = 0), i3 = s3.write - a4, i3 > e3.avail_out && (i3 = e3.avail_out), 0 !== i3 && t3 == n && (t3 = 0), e3.avail_out -= i3, e3.total_out += i3, e3.next_out.set(s3.win.subarray(a4, a4 + i3), r4), r4 += i3, a4 += i3), e3.next_out_index = r4, s3.read = a4, t3;
  }, s3.proc = function(n3, r4) {
    let a4, f3, x3, k3, v3, S2, z3, A3;
    for (k3 = n3.next_in_index, v3 = n3.avail_in, f3 = s3.bitb, x3 = s3.bitk, S2 = s3.write, z3 = S2 < s3.read ? s3.read - S2 - 1 : s3.end - S2; ; ) {
      let U3, D2, E3, F2, T3, O2, C2, W2;
      switch (l3) {
        case 0:
          for (; x3 < 3; ) {
            if (0 === v3) return s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
            r4 = 0, v3--, f3 |= (255 & n3.read_byte(k3++)) << x3, x3 += 8;
          }
          switch (a4 = 7 & f3, m3 = 1 & a4, a4 >>> 1) {
            case 0:
              f3 >>>= 3, x3 -= 3, a4 = 7 & x3, f3 >>>= a4, x3 -= a4, l3 = 1;
              break;
            case 1:
              U3 = [], D2 = [], E3 = [[]], F2 = [[]], d.inflate_trees_fixed(U3, D2, E3, F2), p3.init(U3[0], D2[0], E3[0], 0, F2[0], 0), f3 >>>= 3, x3 -= 3, l3 = 6;
              break;
            case 2:
              f3 >>>= 3, x3 -= 3, l3 = 3;
              break;
            case 3:
              return f3 >>>= 3, x3 -= 3, l3 = 9, n3.msg = "invalid block type", r4 = t, s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
          }
          break;
        case 1:
          for (; x3 < 32; ) {
            if (0 === v3) return s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
            r4 = 0, v3--, f3 |= (255 & n3.read_byte(k3++)) << x3, x3 += 8;
          }
          if ((~f3 >>> 16 & 65535) != (65535 & f3)) return l3 = 9, n3.msg = "invalid stored block lengths", r4 = t, s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
          c2 = 65535 & f3, f3 = x3 = 0, l3 = 0 !== c2 ? 2 : 0 !== m3 ? 7 : 0;
          break;
        case 2:
          if (0 === v3) return s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
          if (0 === z3 && (S2 == s3.end && 0 !== s3.read && (S2 = 0, z3 = S2 < s3.read ? s3.read - S2 - 1 : s3.end - S2), 0 === z3 && (s3.write = S2, r4 = s3.inflate_flush(n3, r4), S2 = s3.write, z3 = S2 < s3.read ? s3.read - S2 - 1 : s3.end - S2, S2 == s3.end && 0 !== s3.read && (S2 = 0, z3 = S2 < s3.read ? s3.read - S2 - 1 : s3.end - S2), 0 === z3))) return s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
          if (r4 = 0, a4 = c2, a4 > v3 && (a4 = v3), a4 > z3 && (a4 = z3), s3.win.set(n3.read_buf(k3, a4), S2), k3 += a4, v3 -= a4, S2 += a4, z3 -= a4, 0 != (c2 -= a4)) break;
          l3 = 0 !== m3 ? 7 : 0;
          break;
        case 3:
          for (; x3 < 14; ) {
            if (0 === v3) return s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
            r4 = 0, v3--, f3 |= (255 & n3.read_byte(k3++)) << x3, x3 += 8;
          }
          if (u2 = a4 = 16383 & f3, (31 & a4) > 29 || (a4 >> 5 & 31) > 29) return l3 = 9, n3.msg = "too many length or distance symbols", r4 = t, s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
          if (a4 = 258 + (31 & a4) + (a4 >> 5 & 31), !o3 || o3.length < a4) o3 = [];
          else for (A3 = 0; A3 < a4; A3++) o3[A3] = 0;
          f3 >>>= 14, x3 -= 14, _2 = 0, l3 = 4;
        case 4:
          for (; _2 < 4 + (u2 >>> 10); ) {
            for (; x3 < 3; ) {
              if (0 === v3) return s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
              r4 = 0, v3--, f3 |= (255 & n3.read_byte(k3++)) << x3, x3 += 8;
            }
            o3[h[_2++]] = 7 & f3, f3 >>>= 3, x3 -= 3;
          }
          for (; _2 < 19; ) o3[h[_2++]] = 0;
          if (w2[0] = 7, a4 = y3.inflate_trees_bits(o3, w2, b3, g3, n3), 0 != a4) return (r4 = a4) == t && (o3 = null, l3 = 9), s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
          _2 = 0, l3 = 5;
        case 5:
          for (; a4 = u2, !(_2 >= 258 + (31 & a4) + (a4 >> 5 & 31)); ) {
            let e3, c3;
            for (a4 = w2[0]; x3 < a4; ) {
              if (0 === v3) return s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
              r4 = 0, v3--, f3 |= (255 & n3.read_byte(k3++)) << x3, x3 += 8;
            }
            if (a4 = g3[3 * (b3[0] + (f3 & i[a4])) + 1], c3 = g3[3 * (b3[0] + (f3 & i[a4])) + 2], c3 < 16) f3 >>>= a4, x3 -= a4, o3[_2++] = c3;
            else {
              for (A3 = 18 == c3 ? 7 : c3 - 14, e3 = 18 == c3 ? 11 : 3; x3 < a4 + A3; ) {
                if (0 === v3) return s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
                r4 = 0, v3--, f3 |= (255 & n3.read_byte(k3++)) << x3, x3 += 8;
              }
              if (f3 >>>= a4, x3 -= a4, e3 += f3 & i[A3], f3 >>>= A3, x3 -= A3, A3 = _2, a4 = u2, A3 + e3 > 258 + (31 & a4) + (a4 >> 5 & 31) || 16 == c3 && A3 < 1) return o3 = null, l3 = 9, n3.msg = "invalid bit length repeat", r4 = t, s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
              c3 = 16 == c3 ? o3[A3 - 1] : 0;
              do {
                o3[A3++] = c3;
              } while (0 != --e3);
              _2 = A3;
            }
          }
          if (b3[0] = -1, T3 = [], O2 = [], C2 = [], W2 = [], T3[0] = 9, O2[0] = 6, a4 = u2, a4 = y3.inflate_trees_dynamic(257 + (31 & a4), 1 + (a4 >> 5 & 31), o3, T3, O2, C2, W2, g3, n3), 0 != a4) return a4 == t && (o3 = null, l3 = 9), r4 = a4, s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
          p3.init(T3[0], O2[0], g3, C2[0], g3, W2[0]), l3 = 6;
        case 6:
          if (s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, 1 != (r4 = p3.proc(s3, n3, r4))) return s3.inflate_flush(n3, r4);
          if (r4 = 0, p3.free(n3), k3 = n3.next_in_index, v3 = n3.avail_in, f3 = s3.bitb, x3 = s3.bitk, S2 = s3.write, z3 = S2 < s3.read ? s3.read - S2 - 1 : s3.end - S2, 0 === m3) {
            l3 = 0;
            break;
          }
          l3 = 7;
        case 7:
          if (s3.write = S2, r4 = s3.inflate_flush(n3, r4), S2 = s3.write, z3 = S2 < s3.read ? s3.read - S2 - 1 : s3.end - S2, s3.read != s3.write) return s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
          l3 = 8;
        case 8:
          return r4 = 1, s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
        case 9:
          return r4 = t, s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
        default:
          return r4 = e, s3.bitb = f3, s3.bitk = x3, n3.avail_in = v3, n3.total_in += k3 - n3.next_in_index, n3.next_in_index = k3, s3.write = S2, s3.inflate_flush(n3, r4);
      }
    }
  }, s3.free = function(e3) {
    s3.reset(e3, null), s3.win = null, g3 = null;
  }, s3.set_dictionary = function(e3, t3, n3) {
    s3.win.set(e3.subarray(t3, t3 + n3), 0), s3.read = s3.write = n3;
  }, s3.sync_point = function() {
    return 1 == l3 ? 1 : 0;
  };
}
function p() {
  const i3 = this;
  function r3(t3) {
    return t3 && t3.istate ? (t3.total_in = t3.total_out = 0, t3.msg = null, t3.istate.mode = 7, t3.istate.blocks.reset(t3, null), 0) : e;
  }
  i3.mode = 0, i3.method = 0, i3.was = [0], i3.need = 0, i3.marker = 0, i3.wbits = 0, i3.inflateEnd = function(e3) {
    return i3.blocks && i3.blocks.free(e3), i3.blocks = null, 0;
  }, i3.inflateInit = function(t3, n3) {
    return t3.msg = null, i3.blocks = null, n3 < 8 || n3 > 15 ? (i3.inflateEnd(t3), e) : (i3.wbits = n3, t3.istate.blocks = new _(t3, 1 << n3), r3(t3), 0);
  }, i3.inflate = function(i4, r4) {
    let a3, s3;
    if (!i4 || !i4.istate || !i4.next_in) return e;
    const o3 = i4.istate;
    for (r4 = 4 == r4 ? n : 0, a3 = n; ; ) switch (o3.mode) {
      case 0:
        if (0 === i4.avail_in) return a3;
        if (a3 = r4, i4.avail_in--, i4.total_in++, 8 != (15 & (o3.method = i4.read_byte(i4.next_in_index++)))) {
          o3.mode = w, i4.msg = "unknown compression method", o3.marker = 5;
          break;
        }
        if (8 + (o3.method >> 4) > o3.wbits) {
          o3.mode = w, i4.msg = "invalid win size", o3.marker = 5;
          break;
        }
        o3.mode = 1;
      case 1:
        if (0 === i4.avail_in) return a3;
        if (a3 = r4, i4.avail_in--, i4.total_in++, s3 = 255 & i4.read_byte(i4.next_in_index++), ((o3.method << 8) + s3) % 31 != 0) {
          o3.mode = w, i4.msg = "incorrect header check", o3.marker = 5;
          break;
        }
        if (!(32 & s3)) {
          o3.mode = 7;
          break;
        }
        o3.mode = 2;
      case 2:
        if (0 === i4.avail_in) return a3;
        a3 = r4, i4.avail_in--, i4.total_in++, o3.need = (255 & i4.read_byte(i4.next_in_index++)) << 24 & 4278190080, o3.mode = 3;
      case 3:
        if (0 === i4.avail_in) return a3;
        a3 = r4, i4.avail_in--, i4.total_in++, o3.need += (255 & i4.read_byte(i4.next_in_index++)) << 16 & 16711680, o3.mode = 4;
      case 4:
        if (0 === i4.avail_in) return a3;
        a3 = r4, i4.avail_in--, i4.total_in++, o3.need += (255 & i4.read_byte(i4.next_in_index++)) << 8 & 65280, o3.mode = 5;
      case 5:
        return 0 === i4.avail_in ? a3 : (a3 = r4, i4.avail_in--, i4.total_in++, o3.need += 255 & i4.read_byte(i4.next_in_index++), o3.mode = 6, 2);
      case 6:
        return o3.mode = w, i4.msg = "need dictionary", o3.marker = 0, e;
      case 7:
        if (a3 = o3.blocks.proc(i4, a3), a3 == t) {
          o3.mode = w, o3.marker = 0;
          break;
        }
        if (0 == a3 && (a3 = r4), 1 != a3) return a3;
        a3 = r4, o3.blocks.reset(i4, o3.was), o3.mode = 12;
      case 12:
        return i4.avail_in = 0, 1;
      case w:
        return t;
      default:
        return e;
    }
  }, i3.inflateSetDictionary = function(t3, n3, i4) {
    let r4 = 0, a3 = i4;
    if (!t3 || !t3.istate || 6 != t3.istate.mode) return e;
    const s3 = t3.istate;
    return a3 >= 1 << s3.wbits && (a3 = (1 << s3.wbits) - 1, r4 = i4 - a3), s3.blocks.set_dictionary(n3, r4, a3), s3.mode = 7, 0;
  }, i3.inflateSync = function(i4) {
    let a3, s3, o3, l3, c2;
    if (!i4 || !i4.istate) return e;
    const u2 = i4.istate;
    if (u2.mode != w && (u2.mode = w, u2.marker = 0), 0 === (a3 = i4.avail_in)) return n;
    for (s3 = i4.next_in_index, o3 = u2.marker; 0 !== a3 && o3 < 4; ) i4.read_byte(s3) == b[o3] ? o3++ : o3 = 0 !== i4.read_byte(s3) ? 0 : 4 - o3, s3++, a3--;
    return i4.total_in += s3 - i4.next_in_index, i4.next_in_index = s3, i4.avail_in = a3, u2.marker = o3, 4 != o3 ? t : (l3 = i4.total_in, c2 = i4.total_out, r3(i4), i4.total_in = l3, i4.total_out = c2, u2.mode = 7, 0);
  }, i3.inflateSyncPoint = function(t3) {
    return t3 && t3.istate && t3.istate.blocks ? t3.istate.blocks.sync_point() : e;
  };
}
function m() {
}
function T(e3) {
  const { baseURL: t3, chunkSize: n3, maxWorkers: i3, terminateWorkerTimeout: r3, useCompressionStream: a3, useWebWorkers: s3, Deflate: o3, Inflate: l3, CompressionStream: c2, DecompressionStream: u2, workerScripts: d2 } = e3;
  if (O("baseURL", t3), O("chunkSize", n3), O("maxWorkers", i3), O("terminateWorkerTimeout", r3), O("useCompressionStream", a3), O("useWebWorkers", s3), o3 && (F.CompressionStream = new U(o3)), l3 && (F.DecompressionStream = new U(l3)), O("CompressionStream", c2), O("DecompressionStream", u2), d2 !== S) {
    const { deflate: e4, inflate: t4 } = d2;
    if ((e4 || t4) && (F.workerScripts || (F.workerScripts = {})), e4) {
      if (!Array.isArray(e4)) throw new Error("workerScripts.deflate must be an array");
      F.workerScripts.deflate = e4;
    }
    if (t4) {
      if (!Array.isArray(t4)) throw new Error("workerScripts.inflate must be an array");
      F.workerScripts.inflate = t4;
    }
  }
}
function O(e3, t3) {
  t3 !== S && (F[e3] = t3);
}
function Z(e3) {
  return V ? crypto.getRandomValues(e3) : B.getRandomValues(e3);
}
function _e(e3, t3, n3, i3, r3, a3) {
  const { ctr: s3, hmac: o3, pending: l3 } = e3, c2 = t3.length - r3;
  let u2;
  for (l3.length && (t3 = pe(l3, t3), n3 = (function(e4, t4) {
    if (t4 && t4 > e4.length) {
      const n4 = e4;
      (e4 = new Uint8Array(t4)).set(n4, 0);
    }
    return e4;
  })(n3, c2 - c2 % G)), u2 = 0; u2 <= c2 - G; u2 += G) {
    const e4 = ye(se, me(t3, u2, u2 + G));
    a3 && o3.update(e4);
    const r4 = s3.update(e4);
    a3 || o3.update(r4), n3.set(ge(se, r4), u2 + i3);
  }
  return e3.pending = me(t3, u2), n3;
}
async function we(e3, t3, n3, i3) {
  e3.password = null;
  const r3 = await (async function(e4, t4, n4, i4, r4) {
    if (!ue) return N.importKey(t4);
    try {
      return await re.importKey(e4, t4, n4, i4, r4);
    } catch (e5) {
      return ue = false, N.importKey(t4);
    }
  })("raw", n3, Q, false, Y), a3 = await (async function(e4, t4, n4) {
    if (!de) return N.pbkdf2(t4, e4.salt, X.iterations, n4);
    try {
      return await re.deriveBits(e4, t4, n4);
    } catch (i4) {
      return de = false, N.pbkdf2(t4, e4.salt, X.iterations, n4);
    }
  })(Object.assign({ salt: i3 }, X), r3, 8 * (2 * ee[t3] + 2)), s3 = new Uint8Array(a3), o3 = ye(se, me(s3, 0, ee[t3])), l3 = ye(se, me(s3, ee[t3], 2 * ee[t3])), c2 = me(s3, 2 * ee[t3]);
  return Object.assign(e3, { keys: { key: o3, authentication: l3, passwordVerification: c2 }, ctr: new le(new oe(o3), Array.from(ne)), hmac: new ce(l3) }), c2;
}
function be(e3, t3) {
  return t3 === S ? (function(e4) {
    if (typeof TextEncoder == z) {
      e4 = unescape(encodeURIComponent(e4));
      const t4 = new Uint8Array(e4.length);
      for (let n3 = 0; n3 < t4.length; n3++) t4[n3] = e4.charCodeAt(n3);
      return t4;
    }
    return new TextEncoder().encode(e4);
  })(e3) : t3;
}
function pe(e3, t3) {
  let n3 = e3;
  return e3.length + t3.length && (n3 = new Uint8Array(e3.length + t3.length), n3.set(e3, 0), n3.set(t3, e3.length)), n3;
}
function me(e3, t3, n3) {
  return e3.subarray(t3, n3);
}
function ge(e3, t3) {
  return e3.fromBits(t3);
}
function ye(e3, t3) {
  return e3.toBits(t3);
}
function Se(e3, t3) {
  const n3 = new Uint8Array(t3.length);
  for (let i3 = 0; i3 < t3.length; i3++) n3[i3] = De(e3) ^ t3[i3], Ue(e3, n3[i3]);
  return n3;
}
function ze(e3, t3) {
  const n3 = new Uint8Array(t3.length);
  for (let i3 = 0; i3 < t3.length; i3++) n3[i3] = De(e3) ^ t3[i3], Ue(e3, t3[i3]);
  return n3;
}
function Ae(e3, t3) {
  const n3 = [305419896, 591751049, 878082192];
  Object.assign(e3, { keys: n3, crcKey0: new W(n3[0]), crcKey2: new W(n3[2]) });
  for (let n4 = 0; n4 < t3.length; n4++) Ue(e3, t3.charCodeAt(n4));
}
function Ue(e3, t3) {
  let [n3, i3, r3] = e3.keys;
  e3.crcKey0.append([t3]), n3 = ~e3.crcKey0.get(), i3 = Fe(Math.imul(Fe(i3 + Ee(n3)), 134775813) + 1), e3.crcKey2.append([i3 >>> 24]), r3 = ~e3.crcKey2.get(), e3.keys = [n3, i3, r3];
}
function De(e3) {
  const t3 = 2 | e3.keys[2];
  return Ee(Math.imul(t3, 1 ^ t3) >>> 8);
}
function Ee(e3) {
  return 255 & e3;
}
function Fe(e3) {
  return 4294967295 & e3;
}
function We(e3) {
  return Le(e3, new TransformStream({ transform(e4, t3) {
    e4 && e4.length && t3.enqueue(e4);
  } }));
}
function je(e3, t3, n3) {
  t3 = Le(t3, new TransformStream({ flush: n3 })), Object.defineProperty(e3, "readable", { get: () => t3 });
}
function Me(e3, t3, n3, i3, r3) {
  try {
    e3 = Le(e3, new (t3 && i3 ? i3 : r3)(Te, n3));
  } catch (i4) {
    if (!t3) return e3;
    try {
      e3 = Le(e3, new r3(Te, n3));
    } catch (t4) {
      return e3;
    }
  }
  return e3;
}
function Le(e3, t3) {
  return e3.pipeThrough(t3);
}
async function Je(e3, ...t3) {
  try {
    await e3(...t3);
  } catch (e4) {
  }
}
function Qe(e3, t3) {
  return { run: () => (async function({ options: e4, readable: t4, writable: n3, onTaskFinished: i3 }, r3) {
    try {
      const i4 = new qe(e4, r3);
      await t4.pipeThrough(i4).pipeTo(n3, { preventClose: true, preventAbort: true });
      const { signature: a3, inputSize: s3, outputSize: o3 } = i4;
      return { signature: a3, inputSize: s3, outputSize: o3 };
    } finally {
      i3();
    }
  })(e3, t3) };
}
function Xe(e3, t3) {
  const { baseURL: n3, chunkSize: i3 } = t3;
  if (!e3.interface) {
    let r3;
    try {
      r3 = (function(e4, t4, n4) {
        const i4 = { type: "module" };
        let r4, a3;
        typeof e4 == A && (e4 = e4());
        try {
          r4 = new URL(e4, t4);
        } catch (t5) {
          r4 = e4;
        }
        if (Ye) try {
          a3 = new Worker(r4);
        } catch (e5) {
          Ye = false, a3 = new Worker(r4, i4);
        }
        else a3 = new Worker(r4, i4);
        return a3.addEventListener(Pe, ((e5) => (async function({ data: e6 }, t5) {
          const { type: n5, value: i5, messageId: r5, result: a4, error: s3 } = e6, { reader: o3, writer: l3, resolveResult: c2, rejectResult: u2, onTaskFinished: d2 } = t5;
          try {
            if (s3) {
              const { message: e7, stack: t6, code: n6, name: i6 } = s3, r6 = new Error(e7);
              Object.assign(r6, { stack: t6, code: n6, name: i6 }), f3(r6);
            } else {
              if (n5 == Be) {
                const { value: e7, done: n6 } = await o3.read();
                et({ type: Ie, value: e7, done: n6, messageId: r5 }, t5);
              }
              n5 == Ie && (await l3.ready, await l3.write(new Uint8Array(i5)), et({ type: "ack", messageId: r5 }, t5)), n5 == Ne && f3(null, a4);
            }
          } catch (s4) {
            et({ type: Ne, messageId: r5 }, t5), f3(s4);
          }
          function f3(e7, t6) {
            e7 ? u2(e7) : c2(t6), l3 && l3.releaseLock(), d2();
          }
        })(e5, n4))), a3;
      })(e3.scripts[0], n3, e3);
    } catch (n4) {
      return Ke = false, Qe(e3, t3);
    }
    Object.assign(e3, { worker: r3, interface: { run: () => (async function(e4, t4) {
      let n4, i4;
      const r4 = new Promise(((e5, t5) => {
        n4 = e5, i4 = t5;
      }));
      Object.assign(e4, { reader: null, writer: null, resolveResult: n4, rejectResult: i4, result: r4 });
      const { readable: a3, options: s3, scripts: o3 } = e4, { writable: l3, closed: c2 } = (function(e5) {
        let t5;
        const n5 = new Promise(((e6) => t5 = e6)), i5 = new WritableStream({ async write(t6) {
          const n6 = e5.getWriter();
          await n6.ready, await n6.write(t6), n6.releaseLock();
        }, close() {
          t5();
        }, abort: (t6) => e5.getWriter().abort(t6) });
        return { writable: i5, closed: n5 };
      })(e4.writable), u2 = et({ type: Re, scripts: o3.slice(1), options: s3, config: t4, readable: a3, writable: l3 }, e4);
      u2 || Object.assign(e4, { reader: a3.getReader(), writer: l3.getWriter() });
      const d2 = await r4;
      u2 || await l3.getWriter().close();
      return await c2, d2;
    })(e3, { chunkSize: i3 }) } });
  }
  return e3.interface;
}
function et(e3, { worker: t3, writer: n3, onTaskFinished: i3, transferStreams: r3 }) {
  try {
    const { value: n4, readable: i4, writable: a3 } = e3, s3 = [];
    if (n4 && (n4.byteLength < n4.buffer.byteLength ? e3.value = n4.buffer.slice(0, n4.byteLength) : e3.value = n4.buffer, s3.push(e3.value)), r3 && $e ? (i4 && s3.push(i4), a3 && s3.push(a3)) : e3.readable = e3.writable = null, s3.length) try {
      return t3.postMessage(e3, s3), true;
    } catch (n5) {
      $e = false, e3.readable = e3.writable = null, t3.postMessage(e3);
    }
    else t3.postMessage(e3);
  } catch (e4) {
    throw n3 && n3.releaseLock(), i3(), e4;
  }
}
async function rt(e3, t3) {
  const { options: n3, config: i3 } = t3, { transferStreams: r3, useWebWorkers: a3, useCompressionStream: s3, codecType: o3, compressed: l3, signed: c2, encrypted: u2 } = n3, { workerScripts: d2, maxWorkers: f3 } = i3;
  t3.transferStreams = r3 || r3 === S;
  const h3 = !(l3 || c2 || u2 || t3.transferStreams);
  return t3.useWebWorkers = !h3 && (a3 || a3 === S && i3.useWebWorkers), t3.scripts = t3.useWebWorkers && d2 ? d2[o3] : [], n3.useCompressionStream = s3 || s3 === S && i3.useCompressionStream, (await (async function() {
    const n4 = tt.find(((e4) => !e4.busy));
    if (n4) return at(n4), new Ze(n4, e3, t3, _2);
    if (tt.length < f3) {
      const n5 = { indexWorker: it };
      return it++, tt.push(n5), new Ze(n5, e3, t3, _2);
    }
    return new Promise(((n5) => nt.push({ resolve: n5, stream: e3, workerOptions: t3 })));
  })()).run();
  function _2(e4) {
    if (nt.length) {
      const [{ resolve: t4, stream: n4, workerOptions: i4 }] = nt.splice(0, 1);
      t4(new Ze(e4, n4, i4, _2));
    } else e4.worker ? (at(e4), (function(e5, t4) {
      const { config: n4 } = t4, { terminateWorkerTimeout: i4 } = n4;
      Number.isFinite(i4) && i4 >= 0 && (e5.terminated ? e5.terminated = false : e5.terminateTimeout = setTimeout((async () => {
        tt = tt.filter(((t5) => t5 != e5));
        try {
          await e5.terminate();
        } catch (e6) {
        }
      }), i4));
    })(e4, t3)) : tt = tt.filter(((t4) => t4 != e4));
  }
}
function at(e3) {
  const { terminateTimeout: t3 } = e3;
  t3 && (clearTimeout(t3), e3.terminateTimeout = null);
}
async function wt(e3, t3) {
  if (!e3.init || e3.initialized) return Promise.resolve();
  await e3.init(t3);
}
function bt(e3) {
  return Array.isArray(e3) && (e3 = new ht(e3)), e3 instanceof ReadableStream && (e3 = { readable: e3 }), e3;
}
function pt(e3, t3, n3, i3) {
  return e3.readUint8Array(t3, n3, i3);
}
function yt(e3, t3) {
  return t3 && "cp437" == t3.trim().toLowerCase() ? (function(e4) {
    if (gt) {
      let t4 = "";
      for (let n3 = 0; n3 < e4.length; n3++) t4 += mt[e4[n3]];
      return t4;
    }
    return new TextDecoder().decode(e4);
  })(e3) : new TextDecoder(t3).decode(e3);
}
function Zt(e3, t3, n3) {
  const i3 = e3.rawBitFlag = en(t3, n3 + 2), r3 = !(1 & ~i3), a3 = tn(t3, n3 + 6);
  Object.assign(e3, { encrypted: r3, version: en(t3, n3), bitFlag: { level: (6 & i3) >> 1, dataDescriptor: !(8 & ~i3), languageEncodingFlag: !(2048 & ~i3) }, rawLastModDate: a3, lastModDate: Xt(a3), filenameLength: en(t3, n3 + 22), extraFieldLength: en(t3, n3 + 24) });
}
function Gt(e3, t3, n3, i3, r3) {
  const { rawExtraField: a3 } = t3, s3 = t3.extraField = /* @__PURE__ */ new Map(), o3 = rn(new Uint8Array(a3));
  let l3 = 0;
  try {
    for (; l3 < a3.length; ) {
      const e4 = en(o3, l3), t4 = en(o3, l3 + 2);
      s3.set(e4, { type: e4, data: a3.slice(l3 + 4, l3 + 4 + t4) }), l3 += 4 + t4;
    }
  } catch (e4) {
  }
  const c2 = en(n3, i3 + 4);
  Object.assign(t3, { signature: tn(n3, i3 + 10), uncompressedSize: tn(n3, i3 + 18), compressedSize: tn(n3, i3 + 14) });
  const u2 = s3.get(1);
  u2 && (!(function(e4, t4) {
    t4.zip64 = true;
    const n4 = rn(e4.data), i4 = Vt.filter((([e5, n5]) => t4[e5] == n5));
    for (let r4 = 0, a4 = 0; r4 < i4.length; r4++) {
      const [s4, o4] = i4[r4];
      if (t4[s4] == o4) {
        const i5 = qt[o4];
        t4[s4] = e4[s4] = i5.getValue(n4, a4), a4 += i5.bytes;
      } else if (e4[s4]) throw new Error(Pt);
    }
  })(u2, t3), t3.extraFieldZip64 = u2);
  const d2 = s3.get(28789);
  d2 && (Jt(d2, xt, kt, t3, e3), t3.extraFieldUnicodePath = d2);
  const f3 = s3.get(25461);
  f3 && (Jt(f3, vt, St, t3, e3), t3.extraFieldUnicodeComment = f3);
  const h3 = s3.get(39169);
  h3 ? (!(function(e4, t4, n4) {
    const i4 = rn(e4.data), r4 = $t(i4, 4);
    Object.assign(e4, { vendorVersion: $t(i4, 0), vendorId: $t(i4, 2), strength: r4, originalCompressionMethod: n4, compressionMethod: en(i4, 5) }), t4.compressionMethod = e4.compressionMethod;
  })(h3, t3, c2), t3.extraFieldAES = h3) : t3.compressionMethod = c2;
  const _2 = s3.get(10);
  _2 && (!(function(e4, t4) {
    const n4 = rn(e4.data);
    let i4, r4 = 4;
    try {
      for (; r4 < e4.data.length && !i4; ) {
        const t5 = en(n4, r4), a4 = en(n4, r4 + 2);
        1 == t5 && (i4 = e4.data.slice(r4 + 4, r4 + 4 + a4)), r4 += 4 + a4;
      }
    } catch (e5) {
    }
    try {
      if (i4 && 24 == i4.length) {
        const n5 = rn(i4), r5 = n5.getBigUint64(0, true), a4 = n5.getBigUint64(8, true), s4 = n5.getBigUint64(16, true);
        Object.assign(e4, { rawLastModDate: r5, rawLastAccessDate: a4, rawCreationDate: s4 });
        const o4 = Yt(r5), l4 = Yt(a4), c3 = { lastModDate: o4, lastAccessDate: l4, creationDate: Yt(s4) };
        Object.assign(e4, c3), Object.assign(t4, c3);
      }
    } catch (e5) {
    }
  })(_2, t3), t3.extraFieldNTFS = _2);
  const w2 = s3.get(21589);
  w2 && (!(function(e4, t4, n4) {
    const i4 = rn(e4.data), r4 = $t(i4, 0), a4 = [], s4 = [];
    n4 ? (1 & ~r4 || (a4.push(Et), s4.push(Ft)), 2 & ~r4 || (a4.push(Tt), s4.push(Ot)), 4 & ~r4 || (a4.push(Ct), s4.push(Wt))) : e4.data.length >= 5 && (a4.push(Et), s4.push(Ft));
    let o4 = 1;
    a4.forEach(((n5, r5) => {
      if (e4.data.length >= o4 + 4) {
        const a5 = tn(i4, o4);
        t4[n5] = e4[n5] = new Date(1e3 * a5);
        const l4 = s4[r5];
        e4[l4] = a5;
      }
      o4 += 4;
    }));
  })(w2, t3, r3), t3.extraFieldExtendedTimestamp = w2);
  const b3 = s3.get(6534);
  b3 && (t3.extraFieldUSDZ = b3);
}
function Jt(e3, t3, n3, i3, r3) {
  const a3 = rn(e3.data), s3 = new W();
  s3.append(r3[n3]);
  const o3 = rn(new Uint8Array(4));
  o3.setUint32(0, s3.get(), true);
  const l3 = tn(a3, 1);
  Object.assign(e3, { version: $t(a3, 0), [t3]: yt(e3.data.subarray(5)), valid: !r3.bitFlag.languageEncodingFlag && l3 == tn(o3, 0) }), e3.valid && (i3[t3] = e3[t3], i3[t3 + "UTF8"] = true);
}
function Qt(e3, t3, n3) {
  return t3[n3] === S ? e3.options[n3] : t3[n3];
}
function Xt(e3) {
  const t3 = (4294901760 & e3) >> 16, n3 = 65535 & e3;
  try {
    return new Date(1980 + ((65024 & t3) >> 9), ((480 & t3) >> 5) - 1, 31 & t3, (63488 & n3) >> 11, (2016 & n3) >> 5, 2 * (31 & n3), 0);
  } catch (e4) {
  }
}
function Yt(e3) {
  return new Date(Number(e3 / BigInt(1e4) - BigInt(116444736e5)));
}
function $t(e3, t3) {
  return e3.getUint8(t3);
}
function en(e3, t3) {
  return e3.getUint16(t3, true);
}
function tn(e3, t3) {
  return e3.getUint32(t3, true);
}
function nn(e3, t3) {
  return Number(e3.getBigUint64(t3, true));
}
function rn(e3) {
  return new DataView(e3.buffer);
}
var e, t, n, i, r, a, s, o, l, c, u, h, w, b, g, y, x, k, v, S, z, A, U, D, E, F, C, W, j, M, L, P, R, B, I, N, V, q, H, K, G, J, Q, X, Y, $, ee, te, ne, ie, re, ae, se, oe, le, ce, ue, de, fe, he, xe, ke, ve, Te, Oe, Ce, Pe, Re, Be, Ie, Ne, Ve, qe, He, Ke, Ze, Ge, Ye, $e, tt, nt, it, st, ot, lt, ct, ut, dt, ft, ht, _t, mt, gt, xt, kt, vt, St, zt, At, Ut, Dt, Et, Ft, Tt, Ot, Ct, Wt, jt, Mt, Lt, Pt, Rt, Bt, It, Nt, Vt, qt, Ht, Kt;
var init_zip = __esm({
  "node_modules/foliate-js/vendor/zip.js"() {
    e = -2;
    t = -3;
    n = -5;
    i = [0, 1, 3, 7, 15, 31, 63, 127, 255, 511, 1023, 2047, 4095, 8191, 16383, 32767, 65535];
    r = [96, 7, 256, 0, 8, 80, 0, 8, 16, 84, 8, 115, 82, 7, 31, 0, 8, 112, 0, 8, 48, 0, 9, 192, 80, 7, 10, 0, 8, 96, 0, 8, 32, 0, 9, 160, 0, 8, 0, 0, 8, 128, 0, 8, 64, 0, 9, 224, 80, 7, 6, 0, 8, 88, 0, 8, 24, 0, 9, 144, 83, 7, 59, 0, 8, 120, 0, 8, 56, 0, 9, 208, 81, 7, 17, 0, 8, 104, 0, 8, 40, 0, 9, 176, 0, 8, 8, 0, 8, 136, 0, 8, 72, 0, 9, 240, 80, 7, 4, 0, 8, 84, 0, 8, 20, 85, 8, 227, 83, 7, 43, 0, 8, 116, 0, 8, 52, 0, 9, 200, 81, 7, 13, 0, 8, 100, 0, 8, 36, 0, 9, 168, 0, 8, 4, 0, 8, 132, 0, 8, 68, 0, 9, 232, 80, 7, 8, 0, 8, 92, 0, 8, 28, 0, 9, 152, 84, 7, 83, 0, 8, 124, 0, 8, 60, 0, 9, 216, 82, 7, 23, 0, 8, 108, 0, 8, 44, 0, 9, 184, 0, 8, 12, 0, 8, 140, 0, 8, 76, 0, 9, 248, 80, 7, 3, 0, 8, 82, 0, 8, 18, 85, 8, 163, 83, 7, 35, 0, 8, 114, 0, 8, 50, 0, 9, 196, 81, 7, 11, 0, 8, 98, 0, 8, 34, 0, 9, 164, 0, 8, 2, 0, 8, 130, 0, 8, 66, 0, 9, 228, 80, 7, 7, 0, 8, 90, 0, 8, 26, 0, 9, 148, 84, 7, 67, 0, 8, 122, 0, 8, 58, 0, 9, 212, 82, 7, 19, 0, 8, 106, 0, 8, 42, 0, 9, 180, 0, 8, 10, 0, 8, 138, 0, 8, 74, 0, 9, 244, 80, 7, 5, 0, 8, 86, 0, 8, 22, 192, 8, 0, 83, 7, 51, 0, 8, 118, 0, 8, 54, 0, 9, 204, 81, 7, 15, 0, 8, 102, 0, 8, 38, 0, 9, 172, 0, 8, 6, 0, 8, 134, 0, 8, 70, 0, 9, 236, 80, 7, 9, 0, 8, 94, 0, 8, 30, 0, 9, 156, 84, 7, 99, 0, 8, 126, 0, 8, 62, 0, 9, 220, 82, 7, 27, 0, 8, 110, 0, 8, 46, 0, 9, 188, 0, 8, 14, 0, 8, 142, 0, 8, 78, 0, 9, 252, 96, 7, 256, 0, 8, 81, 0, 8, 17, 85, 8, 131, 82, 7, 31, 0, 8, 113, 0, 8, 49, 0, 9, 194, 80, 7, 10, 0, 8, 97, 0, 8, 33, 0, 9, 162, 0, 8, 1, 0, 8, 129, 0, 8, 65, 0, 9, 226, 80, 7, 6, 0, 8, 89, 0, 8, 25, 0, 9, 146, 83, 7, 59, 0, 8, 121, 0, 8, 57, 0, 9, 210, 81, 7, 17, 0, 8, 105, 0, 8, 41, 0, 9, 178, 0, 8, 9, 0, 8, 137, 0, 8, 73, 0, 9, 242, 80, 7, 4, 0, 8, 85, 0, 8, 21, 80, 8, 258, 83, 7, 43, 0, 8, 117, 0, 8, 53, 0, 9, 202, 81, 7, 13, 0, 8, 101, 0, 8, 37, 0, 9, 170, 0, 8, 5, 0, 8, 133, 0, 8, 69, 0, 9, 234, 80, 7, 8, 0, 8, 93, 0, 8, 29, 0, 9, 154, 84, 7, 83, 0, 8, 125, 0, 8, 61, 0, 9, 218, 82, 7, 23, 0, 8, 109, 0, 8, 45, 0, 9, 186, 0, 8, 13, 0, 8, 141, 0, 8, 77, 0, 9, 250, 80, 7, 3, 0, 8, 83, 0, 8, 19, 85, 8, 195, 83, 7, 35, 0, 8, 115, 0, 8, 51, 0, 9, 198, 81, 7, 11, 0, 8, 99, 0, 8, 35, 0, 9, 166, 0, 8, 3, 0, 8, 131, 0, 8, 67, 0, 9, 230, 80, 7, 7, 0, 8, 91, 0, 8, 27, 0, 9, 150, 84, 7, 67, 0, 8, 123, 0, 8, 59, 0, 9, 214, 82, 7, 19, 0, 8, 107, 0, 8, 43, 0, 9, 182, 0, 8, 11, 0, 8, 139, 0, 8, 75, 0, 9, 246, 80, 7, 5, 0, 8, 87, 0, 8, 23, 192, 8, 0, 83, 7, 51, 0, 8, 119, 0, 8, 55, 0, 9, 206, 81, 7, 15, 0, 8, 103, 0, 8, 39, 0, 9, 174, 0, 8, 7, 0, 8, 135, 0, 8, 71, 0, 9, 238, 80, 7, 9, 0, 8, 95, 0, 8, 31, 0, 9, 158, 84, 7, 99, 0, 8, 127, 0, 8, 63, 0, 9, 222, 82, 7, 27, 0, 8, 111, 0, 8, 47, 0, 9, 190, 0, 8, 15, 0, 8, 143, 0, 8, 79, 0, 9, 254, 96, 7, 256, 0, 8, 80, 0, 8, 16, 84, 8, 115, 82, 7, 31, 0, 8, 112, 0, 8, 48, 0, 9, 193, 80, 7, 10, 0, 8, 96, 0, 8, 32, 0, 9, 161, 0, 8, 0, 0, 8, 128, 0, 8, 64, 0, 9, 225, 80, 7, 6, 0, 8, 88, 0, 8, 24, 0, 9, 145, 83, 7, 59, 0, 8, 120, 0, 8, 56, 0, 9, 209, 81, 7, 17, 0, 8, 104, 0, 8, 40, 0, 9, 177, 0, 8, 8, 0, 8, 136, 0, 8, 72, 0, 9, 241, 80, 7, 4, 0, 8, 84, 0, 8, 20, 85, 8, 227, 83, 7, 43, 0, 8, 116, 0, 8, 52, 0, 9, 201, 81, 7, 13, 0, 8, 100, 0, 8, 36, 0, 9, 169, 0, 8, 4, 0, 8, 132, 0, 8, 68, 0, 9, 233, 80, 7, 8, 0, 8, 92, 0, 8, 28, 0, 9, 153, 84, 7, 83, 0, 8, 124, 0, 8, 60, 0, 9, 217, 82, 7, 23, 0, 8, 108, 0, 8, 44, 0, 9, 185, 0, 8, 12, 0, 8, 140, 0, 8, 76, 0, 9, 249, 80, 7, 3, 0, 8, 82, 0, 8, 18, 85, 8, 163, 83, 7, 35, 0, 8, 114, 0, 8, 50, 0, 9, 197, 81, 7, 11, 0, 8, 98, 0, 8, 34, 0, 9, 165, 0, 8, 2, 0, 8, 130, 0, 8, 66, 0, 9, 229, 80, 7, 7, 0, 8, 90, 0, 8, 26, 0, 9, 149, 84, 7, 67, 0, 8, 122, 0, 8, 58, 0, 9, 213, 82, 7, 19, 0, 8, 106, 0, 8, 42, 0, 9, 181, 0, 8, 10, 0, 8, 138, 0, 8, 74, 0, 9, 245, 80, 7, 5, 0, 8, 86, 0, 8, 22, 192, 8, 0, 83, 7, 51, 0, 8, 118, 0, 8, 54, 0, 9, 205, 81, 7, 15, 0, 8, 102, 0, 8, 38, 0, 9, 173, 0, 8, 6, 0, 8, 134, 0, 8, 70, 0, 9, 237, 80, 7, 9, 0, 8, 94, 0, 8, 30, 0, 9, 157, 84, 7, 99, 0, 8, 126, 0, 8, 62, 0, 9, 221, 82, 7, 27, 0, 8, 110, 0, 8, 46, 0, 9, 189, 0, 8, 14, 0, 8, 142, 0, 8, 78, 0, 9, 253, 96, 7, 256, 0, 8, 81, 0, 8, 17, 85, 8, 131, 82, 7, 31, 0, 8, 113, 0, 8, 49, 0, 9, 195, 80, 7, 10, 0, 8, 97, 0, 8, 33, 0, 9, 163, 0, 8, 1, 0, 8, 129, 0, 8, 65, 0, 9, 227, 80, 7, 6, 0, 8, 89, 0, 8, 25, 0, 9, 147, 83, 7, 59, 0, 8, 121, 0, 8, 57, 0, 9, 211, 81, 7, 17, 0, 8, 105, 0, 8, 41, 0, 9, 179, 0, 8, 9, 0, 8, 137, 0, 8, 73, 0, 9, 243, 80, 7, 4, 0, 8, 85, 0, 8, 21, 80, 8, 258, 83, 7, 43, 0, 8, 117, 0, 8, 53, 0, 9, 203, 81, 7, 13, 0, 8, 101, 0, 8, 37, 0, 9, 171, 0, 8, 5, 0, 8, 133, 0, 8, 69, 0, 9, 235, 80, 7, 8, 0, 8, 93, 0, 8, 29, 0, 9, 155, 84, 7, 83, 0, 8, 125, 0, 8, 61, 0, 9, 219, 82, 7, 23, 0, 8, 109, 0, 8, 45, 0, 9, 187, 0, 8, 13, 0, 8, 141, 0, 8, 77, 0, 9, 251, 80, 7, 3, 0, 8, 83, 0, 8, 19, 85, 8, 195, 83, 7, 35, 0, 8, 115, 0, 8, 51, 0, 9, 199, 81, 7, 11, 0, 8, 99, 0, 8, 35, 0, 9, 167, 0, 8, 3, 0, 8, 131, 0, 8, 67, 0, 9, 231, 80, 7, 7, 0, 8, 91, 0, 8, 27, 0, 9, 151, 84, 7, 67, 0, 8, 123, 0, 8, 59, 0, 9, 215, 82, 7, 19, 0, 8, 107, 0, 8, 43, 0, 9, 183, 0, 8, 11, 0, 8, 139, 0, 8, 75, 0, 9, 247, 80, 7, 5, 0, 8, 87, 0, 8, 23, 192, 8, 0, 83, 7, 51, 0, 8, 119, 0, 8, 55, 0, 9, 207, 81, 7, 15, 0, 8, 103, 0, 8, 39, 0, 9, 175, 0, 8, 7, 0, 8, 135, 0, 8, 71, 0, 9, 239, 80, 7, 9, 0, 8, 95, 0, 8, 31, 0, 9, 159, 84, 7, 99, 0, 8, 127, 0, 8, 63, 0, 9, 223, 82, 7, 27, 0, 8, 111, 0, 8, 47, 0, 9, 191, 0, 8, 15, 0, 8, 143, 0, 8, 79, 0, 9, 255];
    a = [80, 5, 1, 87, 5, 257, 83, 5, 17, 91, 5, 4097, 81, 5, 5, 89, 5, 1025, 85, 5, 65, 93, 5, 16385, 80, 5, 3, 88, 5, 513, 84, 5, 33, 92, 5, 8193, 82, 5, 9, 90, 5, 2049, 86, 5, 129, 192, 5, 24577, 80, 5, 2, 87, 5, 385, 83, 5, 25, 91, 5, 6145, 81, 5, 7, 89, 5, 1537, 85, 5, 97, 93, 5, 24577, 80, 5, 4, 88, 5, 769, 84, 5, 49, 92, 5, 12289, 82, 5, 13, 90, 5, 3073, 86, 5, 193, 192, 5, 24577];
    s = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258, 0, 0];
    o = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0, 112, 112];
    l = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
    c = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
    u = 15;
    d.inflate_trees_fixed = function(e3, t3, n3, i3) {
      return e3[0] = 9, t3[0] = 5, n3[0] = r, i3[0] = a, 0;
    };
    h = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    w = 13;
    b = [0, 0, 255, 255];
    m.prototype = { inflateInit(e3) {
      const t3 = this;
      return t3.istate = new p(), e3 || (e3 = 15), t3.istate.inflateInit(t3, e3);
    }, inflate(t3) {
      const n3 = this;
      return n3.istate ? n3.istate.inflate(n3, t3) : e;
    }, inflateEnd() {
      const t3 = this;
      if (!t3.istate) return e;
      const n3 = t3.istate.inflateEnd(t3);
      return t3.istate = null, n3;
    }, inflateSync() {
      const t3 = this;
      return t3.istate ? t3.istate.inflateSync(t3) : e;
    }, inflateSetDictionary(t3, n3) {
      const i3 = this;
      return i3.istate ? i3.istate.inflateSetDictionary(i3, t3, n3) : e;
    }, read_byte(e3) {
      return this.next_in[e3];
    }, read_buf(e3, t3) {
      return this.next_in.subarray(e3, e3 + t3);
    } };
    g = 4294967295;
    y = 65535;
    x = 33639248;
    k = 101075792;
    v = 22;
    S = void 0;
    z = "undefined";
    A = "function";
    U = class {
      constructor(e3) {
        return class extends TransformStream {
          constructor(t3, n3) {
            const i3 = new e3(n3);
            super({ transform(e4, t4) {
              t4.enqueue(i3.append(e4));
            }, flush(e4) {
              const t4 = i3.flush();
              t4 && e4.enqueue(t4);
            } });
          }
        };
      }
    };
    D = 2;
    try {
      typeof navigator != z && navigator.hardwareConcurrency && (D = navigator.hardwareConcurrency);
    } catch (e3) {
    }
    E = { chunkSize: 524288, maxWorkers: D, terminateWorkerTimeout: 5e3, useWebWorkers: true, useCompressionStream: true, workerScripts: S, CompressionStreamNative: typeof CompressionStream != z && CompressionStream, DecompressionStreamNative: typeof DecompressionStream != z && DecompressionStream };
    F = Object.assign({}, E);
    C = [];
    for (let e3 = 0; e3 < 256; e3++) {
      let t3 = e3;
      for (let e4 = 0; e4 < 8; e4++) 1 & t3 ? t3 = t3 >>> 1 ^ 3988292384 : t3 >>>= 1;
      C[e3] = t3;
    }
    W = class {
      constructor(e3) {
        this.crc = e3 || -1;
      }
      append(e3) {
        let t3 = 0 | this.crc;
        for (let n3 = 0, i3 = 0 | e3.length; n3 < i3; n3++) t3 = t3 >>> 8 ^ C[255 & (t3 ^ e3[n3])];
        this.crc = t3;
      }
      get() {
        return ~this.crc;
      }
    };
    j = class extends TransformStream {
      constructor() {
        let e3;
        const t3 = new W();
        super({ transform(e4, n3) {
          t3.append(e4), n3.enqueue(e4);
        }, flush() {
          const n3 = new Uint8Array(4);
          new DataView(n3.buffer).setUint32(0, t3.get()), e3.value = n3;
        } }), e3 = this;
      }
    };
    M = { concat(e3, t3) {
      if (0 === e3.length || 0 === t3.length) return e3.concat(t3);
      const n3 = e3[e3.length - 1], i3 = M.getPartial(n3);
      return 32 === i3 ? e3.concat(t3) : M._shiftRight(t3, i3, 0 | n3, e3.slice(0, e3.length - 1));
    }, bitLength(e3) {
      const t3 = e3.length;
      if (0 === t3) return 0;
      const n3 = e3[t3 - 1];
      return 32 * (t3 - 1) + M.getPartial(n3);
    }, clamp(e3, t3) {
      if (32 * e3.length < t3) return e3;
      const n3 = (e3 = e3.slice(0, Math.ceil(t3 / 32))).length;
      return t3 &= 31, n3 > 0 && t3 && (e3[n3 - 1] = M.partial(t3, e3[n3 - 1] & 2147483648 >> t3 - 1, 1)), e3;
    }, partial: (e3, t3, n3) => 32 === e3 ? t3 : (n3 ? 0 | t3 : t3 << 32 - e3) + 1099511627776 * e3, getPartial: (e3) => Math.round(e3 / 1099511627776) || 32, _shiftRight(e3, t3, n3, i3) {
      for (void 0 === i3 && (i3 = []); t3 >= 32; t3 -= 32) i3.push(n3), n3 = 0;
      if (0 === t3) return i3.concat(e3);
      for (let r4 = 0; r4 < e3.length; r4++) i3.push(n3 | e3[r4] >>> t3), n3 = e3[r4] << 32 - t3;
      const r3 = e3.length ? e3[e3.length - 1] : 0, a3 = M.getPartial(r3);
      return i3.push(M.partial(t3 + a3 & 31, t3 + a3 > 32 ? n3 : i3.pop(), 1)), i3;
    } };
    L = { bytes: { fromBits(e3) {
      const t3 = M.bitLength(e3) / 8, n3 = new Uint8Array(t3);
      let i3;
      for (let r3 = 0; r3 < t3; r3++) 3 & r3 || (i3 = e3[r3 / 4]), n3[r3] = i3 >>> 24, i3 <<= 8;
      return n3;
    }, toBits(e3) {
      const t3 = [];
      let n3, i3 = 0;
      for (n3 = 0; n3 < e3.length; n3++) i3 = i3 << 8 | e3[n3], 3 & ~n3 || (t3.push(i3), i3 = 0);
      return 3 & n3 && t3.push(M.partial(8 * (3 & n3), i3)), t3;
    } } };
    P = { sha1: class {
      constructor(e3) {
        const t3 = this;
        t3.blockSize = 512, t3._init = [1732584193, 4023233417, 2562383102, 271733878, 3285377520], t3._key = [1518500249, 1859775393, 2400959708, 3395469782], e3 ? (t3._h = e3._h.slice(0), t3._buffer = e3._buffer.slice(0), t3._length = e3._length) : t3.reset();
      }
      reset() {
        const e3 = this;
        return e3._h = e3._init.slice(0), e3._buffer = [], e3._length = 0, e3;
      }
      update(e3) {
        const t3 = this;
        "string" == typeof e3 && (e3 = L.utf8String.toBits(e3));
        const n3 = t3._buffer = M.concat(t3._buffer, e3), i3 = t3._length, r3 = t3._length = i3 + M.bitLength(e3);
        if (r3 > 9007199254740991) throw new Error("Cannot hash more than 2^53 - 1 bits");
        const a3 = new Uint32Array(n3);
        let s3 = 0;
        for (let e4 = t3.blockSize + i3 - (t3.blockSize + i3 & t3.blockSize - 1); e4 <= r3; e4 += t3.blockSize) t3._block(a3.subarray(16 * s3, 16 * (s3 + 1))), s3 += 1;
        return n3.splice(0, 16 * s3), t3;
      }
      finalize() {
        const e3 = this;
        let t3 = e3._buffer;
        const n3 = e3._h;
        t3 = M.concat(t3, [M.partial(1, 1)]);
        for (let e4 = t3.length + 2; 15 & e4; e4++) t3.push(0);
        for (t3.push(Math.floor(e3._length / 4294967296)), t3.push(0 | e3._length); t3.length; ) e3._block(t3.splice(0, 16));
        return e3.reset(), n3;
      }
      _f(e3, t3, n3, i3) {
        return e3 <= 19 ? t3 & n3 | ~t3 & i3 : e3 <= 39 ? t3 ^ n3 ^ i3 : e3 <= 59 ? t3 & n3 | t3 & i3 | n3 & i3 : e3 <= 79 ? t3 ^ n3 ^ i3 : void 0;
      }
      _S(e3, t3) {
        return t3 << e3 | t3 >>> 32 - e3;
      }
      _block(e3) {
        const t3 = this, n3 = t3._h, i3 = Array(80);
        for (let t4 = 0; t4 < 16; t4++) i3[t4] = e3[t4];
        let r3 = n3[0], a3 = n3[1], s3 = n3[2], o3 = n3[3], l3 = n3[4];
        for (let e4 = 0; e4 <= 79; e4++) {
          e4 >= 16 && (i3[e4] = t3._S(1, i3[e4 - 3] ^ i3[e4 - 8] ^ i3[e4 - 14] ^ i3[e4 - 16]));
          const n4 = t3._S(5, r3) + t3._f(e4, a3, s3, o3) + l3 + i3[e4] + t3._key[Math.floor(e4 / 20)] | 0;
          l3 = o3, o3 = s3, s3 = t3._S(30, a3), a3 = r3, r3 = n4;
        }
        n3[0] = n3[0] + r3 | 0, n3[1] = n3[1] + a3 | 0, n3[2] = n3[2] + s3 | 0, n3[3] = n3[3] + o3 | 0, n3[4] = n3[4] + l3 | 0;
      }
    } };
    R = { aes: class {
      constructor(e3) {
        const t3 = this;
        t3._tables = [[[], [], [], [], []], [[], [], [], [], []]], t3._tables[0][0][0] || t3._precompute();
        const n3 = t3._tables[0][4], i3 = t3._tables[1], r3 = e3.length;
        let a3, s3, o3, l3 = 1;
        if (4 !== r3 && 6 !== r3 && 8 !== r3) throw new Error("invalid aes key size");
        for (t3._key = [s3 = e3.slice(0), o3 = []], a3 = r3; a3 < 4 * r3 + 28; a3++) {
          let e4 = s3[a3 - 1];
          (a3 % r3 == 0 || 8 === r3 && a3 % r3 == 4) && (e4 = n3[e4 >>> 24] << 24 ^ n3[e4 >> 16 & 255] << 16 ^ n3[e4 >> 8 & 255] << 8 ^ n3[255 & e4], a3 % r3 == 0 && (e4 = e4 << 8 ^ e4 >>> 24 ^ l3 << 24, l3 = l3 << 1 ^ 283 * (l3 >> 7))), s3[a3] = s3[a3 - r3] ^ e4;
        }
        for (let e4 = 0; a3; e4++, a3--) {
          const t4 = s3[3 & e4 ? a3 : a3 - 4];
          o3[e4] = a3 <= 4 || e4 < 4 ? t4 : i3[0][n3[t4 >>> 24]] ^ i3[1][n3[t4 >> 16 & 255]] ^ i3[2][n3[t4 >> 8 & 255]] ^ i3[3][n3[255 & t4]];
        }
      }
      encrypt(e3) {
        return this._crypt(e3, 0);
      }
      decrypt(e3) {
        return this._crypt(e3, 1);
      }
      _precompute() {
        const e3 = this._tables[0], t3 = this._tables[1], n3 = e3[4], i3 = t3[4], r3 = [], a3 = [];
        let s3, o3, l3, c2;
        for (let e4 = 0; e4 < 256; e4++) a3[(r3[e4] = e4 << 1 ^ 283 * (e4 >> 7)) ^ e4] = e4;
        for (let u2 = s3 = 0; !n3[u2]; u2 ^= o3 || 1, s3 = a3[s3] || 1) {
          let a4 = s3 ^ s3 << 1 ^ s3 << 2 ^ s3 << 3 ^ s3 << 4;
          a4 = a4 >> 8 ^ 255 & a4 ^ 99, n3[u2] = a4, i3[a4] = u2, c2 = r3[l3 = r3[o3 = r3[u2]]];
          let d2 = 16843009 * c2 ^ 65537 * l3 ^ 257 * o3 ^ 16843008 * u2, f3 = 257 * r3[a4] ^ 16843008 * a4;
          for (let n4 = 0; n4 < 4; n4++) e3[n4][u2] = f3 = f3 << 24 ^ f3 >>> 8, t3[n4][a4] = d2 = d2 << 24 ^ d2 >>> 8;
        }
        for (let n4 = 0; n4 < 5; n4++) e3[n4] = e3[n4].slice(0), t3[n4] = t3[n4].slice(0);
      }
      _crypt(e3, t3) {
        if (4 !== e3.length) throw new Error("invalid aes block size");
        const n3 = this._key[t3], i3 = n3.length / 4 - 2, r3 = [0, 0, 0, 0], a3 = this._tables[t3], s3 = a3[0], o3 = a3[1], l3 = a3[2], c2 = a3[3], u2 = a3[4];
        let d2, f3, h3, _2 = e3[0] ^ n3[0], w2 = e3[t3 ? 3 : 1] ^ n3[1], b3 = e3[2] ^ n3[2], p3 = e3[t3 ? 1 : 3] ^ n3[3], m3 = 4;
        for (let e4 = 0; e4 < i3; e4++) d2 = s3[_2 >>> 24] ^ o3[w2 >> 16 & 255] ^ l3[b3 >> 8 & 255] ^ c2[255 & p3] ^ n3[m3], f3 = s3[w2 >>> 24] ^ o3[b3 >> 16 & 255] ^ l3[p3 >> 8 & 255] ^ c2[255 & _2] ^ n3[m3 + 1], h3 = s3[b3 >>> 24] ^ o3[p3 >> 16 & 255] ^ l3[_2 >> 8 & 255] ^ c2[255 & w2] ^ n3[m3 + 2], p3 = s3[p3 >>> 24] ^ o3[_2 >> 16 & 255] ^ l3[w2 >> 8 & 255] ^ c2[255 & b3] ^ n3[m3 + 3], m3 += 4, _2 = d2, w2 = f3, b3 = h3;
        for (let e4 = 0; e4 < 4; e4++) r3[t3 ? 3 & -e4 : e4] = u2[_2 >>> 24] << 24 ^ u2[w2 >> 16 & 255] << 16 ^ u2[b3 >> 8 & 255] << 8 ^ u2[255 & p3] ^ n3[m3++], d2 = _2, _2 = w2, w2 = b3, b3 = p3, p3 = d2;
        return r3;
      }
    } };
    B = { getRandomValues(e3) {
      const t3 = new Uint32Array(e3.buffer), n3 = (e4) => {
        let t4 = 987654321;
        const n4 = 4294967295;
        return function() {
          t4 = 36969 * (65535 & t4) + (t4 >> 16) & n4;
          return (((t4 << 16) + (e4 = 18e3 * (65535 & e4) + (e4 >> 16) & n4) & n4) / 4294967296 + 0.5) * (Math.random() > 0.5 ? 1 : -1);
        };
      };
      for (let i3, r3 = 0; r3 < e3.length; r3 += 4) {
        const e4 = n3(4294967296 * (i3 || Math.random()));
        i3 = 987654071 * e4(), t3[r3 / 4] = 4294967296 * e4() | 0;
      }
      return e3;
    } };
    I = { ctrGladman: class {
      constructor(e3, t3) {
        this._prf = e3, this._initIv = t3, this._iv = t3;
      }
      reset() {
        this._iv = this._initIv;
      }
      update(e3) {
        return this.calculate(this._prf, e3, this._iv);
      }
      incWord(e3) {
        if (255 & ~(e3 >> 24)) e3 += 1 << 24;
        else {
          let t3 = e3 >> 16 & 255, n3 = e3 >> 8 & 255, i3 = 255 & e3;
          255 === t3 ? (t3 = 0, 255 === n3 ? (n3 = 0, 255 === i3 ? i3 = 0 : ++i3) : ++n3) : ++t3, e3 = 0, e3 += t3 << 16, e3 += n3 << 8, e3 += i3;
        }
        return e3;
      }
      incCounter(e3) {
        0 === (e3[0] = this.incWord(e3[0])) && (e3[1] = this.incWord(e3[1]));
      }
      calculate(e3, t3, n3) {
        let i3;
        if (!(i3 = t3.length)) return [];
        const r3 = M.bitLength(t3);
        for (let r4 = 0; r4 < i3; r4 += 4) {
          this.incCounter(n3);
          const i4 = e3.encrypt(n3);
          t3[r4] ^= i4[0], t3[r4 + 1] ^= i4[1], t3[r4 + 2] ^= i4[2], t3[r4 + 3] ^= i4[3];
        }
        return M.clamp(t3, r3);
      }
    } };
    N = { importKey: (e3) => new N.hmacSha1(L.bytes.toBits(e3)), pbkdf2(e3, t3, n3, i3) {
      if (n3 = n3 || 1e4, i3 < 0 || n3 < 0) throw new Error("invalid params to pbkdf2");
      const r3 = 1 + (i3 >> 5) << 2;
      let a3, s3, o3, l3, c2;
      const u2 = new ArrayBuffer(r3), d2 = new DataView(u2);
      let f3 = 0;
      const h3 = M;
      for (t3 = L.bytes.toBits(t3), c2 = 1; f3 < (r3 || 1); c2++) {
        for (a3 = s3 = e3.encrypt(h3.concat(t3, [c2])), o3 = 1; o3 < n3; o3++) for (s3 = e3.encrypt(s3), l3 = 0; l3 < s3.length; l3++) a3[l3] ^= s3[l3];
        for (o3 = 0; f3 < (r3 || 1) && o3 < a3.length; o3++) d2.setInt32(f3, a3[o3]), f3 += 4;
      }
      return u2.slice(0, i3 / 8);
    }, hmacSha1: class {
      constructor(e3) {
        const t3 = this, n3 = t3._hash = P.sha1, i3 = [[], []];
        t3._baseHash = [new n3(), new n3()];
        const r3 = t3._baseHash[0].blockSize / 32;
        e3.length > r3 && (e3 = new n3().update(e3).finalize());
        for (let t4 = 0; t4 < r3; t4++) i3[0][t4] = 909522486 ^ e3[t4], i3[1][t4] = 1549556828 ^ e3[t4];
        t3._baseHash[0].update(i3[0]), t3._baseHash[1].update(i3[1]), t3._resultHash = new n3(t3._baseHash[0]);
      }
      reset() {
        const e3 = this;
        e3._resultHash = new e3._hash(e3._baseHash[0]), e3._updated = false;
      }
      update(e3) {
        this._updated = true, this._resultHash.update(e3);
      }
      digest() {
        const e3 = this, t3 = e3._resultHash.finalize(), n3 = new e3._hash(e3._baseHash[1]).update(t3).finalize();
        return e3.reset(), n3;
      }
      encrypt(e3) {
        if (this._updated) throw new Error("encrypt on already updated hmac called!");
        return this.update(e3), this.digest(e3);
      }
    } };
    V = typeof crypto != z && typeof crypto.getRandomValues == A;
    q = "Invalid password";
    H = "Invalid signature";
    K = "zipjs-abort-check-password";
    G = 16;
    J = { name: "PBKDF2" };
    Q = Object.assign({ hash: { name: "HMAC" } }, J);
    X = Object.assign({ iterations: 1e3, hash: { name: "SHA-1" } }, J);
    Y = ["deriveBits"];
    $ = [8, 12, 16];
    ee = [16, 24, 32];
    te = 10;
    ne = [0, 0, 0, 0];
    ie = typeof crypto != z;
    re = ie && crypto.subtle;
    ae = ie && typeof re != z;
    se = L.bytes;
    oe = R.aes;
    le = I.ctrGladman;
    ce = N.hmacSha1;
    ue = ie && ae && typeof re.importKey == A;
    de = ie && ae && typeof re.deriveBits == A;
    fe = class extends TransformStream {
      constructor({ password: e3, rawPassword: t3, signed: n3, encryptionStrength: i3, checkPasswordOnly: r3 }) {
        super({ start() {
          Object.assign(this, { ready: new Promise(((e4) => this.resolveReady = e4)), password: be(e3, t3), signed: n3, strength: i3 - 1, pending: new Uint8Array() });
        }, async transform(e4, t4) {
          const n4 = this, { password: i4, strength: a3, resolveReady: s3, ready: o3 } = n4;
          i4 ? (await (async function(e5, t5, n5, i5) {
            const r4 = await we(e5, t5, n5, me(i5, 0, $[t5])), a4 = me(i5, $[t5]);
            if (r4[0] != a4[0] || r4[1] != a4[1]) throw new Error(q);
          })(n4, a3, i4, me(e4, 0, $[a3] + 2)), e4 = me(e4, $[a3] + 2), r3 ? t4.error(new Error(K)) : s3()) : await o3;
          const l3 = new Uint8Array(e4.length - te - (e4.length - te) % G);
          t4.enqueue(_e(n4, e4, l3, 0, te, true));
        }, async flush(e4) {
          const { signed: t4, ctr: n4, hmac: i4, pending: r4, ready: a3 } = this;
          if (i4 && n4) {
            await a3;
            const s3 = me(r4, 0, r4.length - te), o3 = me(r4, r4.length - te);
            let l3 = new Uint8Array();
            if (s3.length) {
              const e5 = ye(se, s3);
              i4.update(e5);
              const t5 = n4.update(e5);
              l3 = ge(se, t5);
            }
            if (t4) {
              const e5 = me(ge(se, i4.digest()), 0, te);
              for (let t5 = 0; t5 < te; t5++) if (e5[t5] != o3[t5]) throw new Error(H);
            }
            e4.enqueue(l3);
          }
        } });
      }
    };
    he = class extends TransformStream {
      constructor({ password: e3, rawPassword: t3, encryptionStrength: n3 }) {
        let i3;
        super({ start() {
          Object.assign(this, { ready: new Promise(((e4) => this.resolveReady = e4)), password: be(e3, t3), strength: n3 - 1, pending: new Uint8Array() });
        }, async transform(e4, t4) {
          const n4 = this, { password: i4, strength: r3, resolveReady: a3, ready: s3 } = n4;
          let o3 = new Uint8Array();
          i4 ? (o3 = await (async function(e5, t5, n5) {
            const i5 = Z(new Uint8Array($[t5])), r4 = await we(e5, t5, n5, i5);
            return pe(i5, r4);
          })(n4, r3, i4), a3()) : await s3;
          const l3 = new Uint8Array(o3.length + e4.length - e4.length % G);
          l3.set(o3, 0), t4.enqueue(_e(n4, e4, l3, o3.length, 0));
        }, async flush(e4) {
          const { ctr: t4, hmac: n4, pending: r3, ready: a3 } = this;
          if (n4 && t4) {
            await a3;
            let s3 = new Uint8Array();
            if (r3.length) {
              const e5 = t4.update(ye(se, r3));
              n4.update(e5), s3 = ge(se, e5);
            }
            i3.signature = ge(se, n4.digest()).slice(0, te), e4.enqueue(pe(s3, i3.signature));
          }
        } }), i3 = this;
      }
    };
    xe = 12;
    ke = class extends TransformStream {
      constructor({ password: e3, passwordVerification: t3, checkPasswordOnly: n3 }) {
        super({ start() {
          Object.assign(this, { password: e3, passwordVerification: t3 }), Ae(this, e3);
        }, transform(e4, t4) {
          const i3 = this;
          if (i3.password) {
            const t5 = Se(i3, e4.subarray(0, xe));
            if (i3.password = null, t5[11] != i3.passwordVerification) throw new Error(q);
            e4 = e4.subarray(xe);
          }
          n3 ? t4.error(new Error(K)) : t4.enqueue(Se(i3, e4));
        } });
      }
    };
    ve = class extends TransformStream {
      constructor({ password: e3, passwordVerification: t3 }) {
        super({ start() {
          Object.assign(this, { password: e3, passwordVerification: t3 }), Ae(this, e3);
        }, transform(e4, t4) {
          const n3 = this;
          let i3, r3;
          if (n3.password) {
            n3.password = null;
            const t5 = Z(new Uint8Array(xe));
            t5[11] = n3.passwordVerification, i3 = new Uint8Array(e4.length + t5.length), i3.set(ze(n3, t5), 0), r3 = xe;
          } else i3 = new Uint8Array(e4.length), r3 = 0;
          i3.set(ze(n3, e4), r3), t4.enqueue(i3);
        } });
      }
    };
    Te = "deflate-raw";
    Oe = class extends TransformStream {
      constructor(e3, { chunkSize: t3, CompressionStream: n3, CompressionStreamNative: i3 }) {
        super({});
        const { compressed: r3, encrypted: a3, useCompressionStream: s3, zipCrypto: o3, signed: l3, level: c2 } = e3, u2 = this;
        let d2, f3, h3 = We(super.readable);
        a3 && !o3 || !l3 || (d2 = new j(), h3 = Le(h3, d2)), r3 && (h3 = Me(h3, s3, { level: c2, chunkSize: t3 }, i3, n3)), a3 && (o3 ? h3 = Le(h3, new ve(e3)) : (f3 = new he(e3), h3 = Le(h3, f3))), je(u2, h3, (() => {
          let e4;
          a3 && !o3 && (e4 = f3.signature), a3 && !o3 || !l3 || (e4 = new DataView(d2.value.buffer).getUint32(0)), u2.signature = e4;
        }));
      }
    };
    Ce = class extends TransformStream {
      constructor(e3, { chunkSize: t3, DecompressionStream: n3, DecompressionStreamNative: i3 }) {
        super({});
        const { zipCrypto: r3, encrypted: a3, signed: s3, signature: o3, compressed: l3, useCompressionStream: c2 } = e3;
        let u2, d2, f3 = We(super.readable);
        a3 && (r3 ? f3 = Le(f3, new ke(e3)) : (d2 = new fe(e3), f3 = Le(f3, d2))), l3 && (f3 = Me(f3, c2, { chunkSize: t3 }, i3, n3)), a3 && !r3 || !s3 || (u2 = new j(), f3 = Le(f3, u2)), je(this, f3, (() => {
          if ((!a3 || r3) && s3) {
            const e4 = new DataView(u2.value.buffer);
            if (o3 != e4.getUint32(0, false)) throw new Error(H);
          }
        }));
      }
    };
    Pe = "message";
    Re = "start";
    Be = "pull";
    Ie = "data";
    Ne = "close";
    Ve = "inflate";
    qe = class extends TransformStream {
      constructor(e3, t3) {
        super({});
        const n3 = this, { codecType: i3 } = e3;
        let r3;
        i3.startsWith("deflate") ? r3 = Oe : i3.startsWith(Ve) && (r3 = Ce);
        let a3 = 0, s3 = 0;
        const o3 = new r3(e3, t3), l3 = super.readable, c2 = new TransformStream({ transform(e4, t4) {
          e4 && e4.length && (s3 += e4.length, t4.enqueue(e4));
        }, flush() {
          Object.assign(n3, { inputSize: s3 });
        } }), u2 = new TransformStream({ transform(e4, t4) {
          e4 && e4.length && (a3 += e4.length, t4.enqueue(e4));
        }, flush() {
          const { signature: e4 } = o3;
          Object.assign(n3, { signature: e4, outputSize: a3, inputSize: s3 });
        } });
        Object.defineProperty(n3, "readable", { get: () => l3.pipeThrough(c2).pipeThrough(o3).pipeThrough(u2) });
      }
    };
    He = class extends TransformStream {
      constructor(e3) {
        let t3;
        super({ transform: function n3(i3, r3) {
          if (t3) {
            const e4 = new Uint8Array(t3.length + i3.length);
            e4.set(t3), e4.set(i3, t3.length), i3 = e4, t3 = null;
          }
          i3.length > e3 ? (r3.enqueue(i3.slice(0, e3)), n3(i3.slice(e3), r3)) : t3 = i3;
        }, flush(e4) {
          t3 && t3.length && e4.enqueue(t3);
        } });
      }
    };
    Ke = typeof Worker != z;
    Ze = class {
      constructor(e3, { readable: t3, writable: n3 }, { options: i3, config: r3, streamOptions: a3, useWebWorkers: s3, transferStreams: o3, scripts: l3 }, c2) {
        const { signal: u2 } = a3;
        return Object.assign(e3, { busy: true, readable: t3.pipeThrough(new He(r3.chunkSize)).pipeThrough(new Ge(t3, a3), { signal: u2 }), writable: n3, options: Object.assign({}, i3), scripts: l3, transferStreams: o3, terminate: () => new Promise(((t4) => {
          const { worker: n4, busy: i4 } = e3;
          n4 ? (i4 ? e3.resolveTerminated = t4 : (n4.terminate(), t4()), e3.interface = null) : t4();
        })), onTaskFinished() {
          const { resolveTerminated: t4 } = e3;
          t4 && (e3.resolveTerminated = null, e3.terminated = true, e3.worker.terminate(), t4()), e3.busy = false, c2(e3);
        } }), (s3 && Ke ? Xe : Qe)(e3, r3);
      }
    };
    Ge = class extends TransformStream {
      constructor(e3, { onstart: t3, onprogress: n3, size: i3, onend: r3 }) {
        let a3 = 0;
        super({ async start() {
          t3 && await Je(t3, i3);
        }, async transform(e4, t4) {
          a3 += e4.length, n3 && await Je(n3, a3, i3), t4.enqueue(e4);
        }, async flush() {
          e3.size = a3, r3 && await Je(r3, a3);
        } });
      }
    };
    Ye = true;
    $e = true;
    tt = [];
    nt = [];
    it = 0;
    st = 65536;
    ot = "writable";
    lt = class {
      constructor() {
        this.size = 0;
      }
      init() {
        this.initialized = true;
      }
    };
    ct = class extends lt {
      get readable() {
        const e3 = this, { chunkSize: t3 = st } = e3, n3 = new ReadableStream({ start() {
          this.chunkOffset = 0;
        }, async pull(i3) {
          const { offset: r3 = 0, size: a3, diskNumberStart: s3 } = n3, { chunkOffset: o3 } = this, l3 = a3 === S ? t3 : Math.min(t3, a3 - o3), c2 = await pt(e3, r3 + o3, l3, s3);
          i3.enqueue(c2), o3 + t3 > a3 || a3 === S && !c2.length && l3 ? i3.close() : this.chunkOffset += t3;
        } });
        return n3;
      }
    };
    ut = class extends ct {
      constructor(e3) {
        super(), Object.assign(this, { blob: e3, size: e3.size });
      }
      async readUint8Array(e3, t3) {
        const n3 = this, i3 = e3 + t3, r3 = e3 || i3 < n3.size ? n3.blob.slice(e3, i3) : n3.blob;
        let a3 = await r3.arrayBuffer();
        return a3.byteLength > t3 && (a3 = a3.slice(e3, i3)), new Uint8Array(a3);
      }
    };
    dt = class extends lt {
      constructor(e3) {
        super();
        const t3 = new TransformStream(), n3 = [];
        e3 && n3.push(["Content-Type", e3]), Object.defineProperty(this, ot, { get: () => t3.writable }), this.blob = new Response(t3.readable, { headers: n3 }).blob();
      }
      getData() {
        return this.blob;
      }
    };
    ft = class extends dt {
      constructor(e3) {
        super(e3), Object.assign(this, { encoding: e3, utf8: !e3 || "utf-8" == e3.toLowerCase() });
      }
      async getData() {
        const { encoding: e3, utf8: t3 } = this, n3 = await super.getData();
        if (n3.text && t3) return n3.text();
        {
          const t4 = new FileReader();
          return new Promise(((i3, r3) => {
            Object.assign(t4, { onload: ({ target: e4 }) => i3(e4.result), onerror: () => r3(t4.error) }), t4.readAsText(n3, e3);
          }));
        }
      }
    };
    ht = class extends ct {
      constructor(e3) {
        super(), this.readers = e3;
      }
      async init() {
        const e3 = this, { readers: t3 } = e3;
        e3.lastDiskNumber = 0, e3.lastDiskOffset = 0, await Promise.all(t3.map((async (n3, i3) => {
          await n3.init(), i3 != t3.length - 1 && (e3.lastDiskOffset += n3.size), e3.size += n3.size;
        }))), super.init();
      }
      async readUint8Array(e3, t3, n3 = 0) {
        const i3 = this, { readers: r3 } = this;
        let a3, s3 = n3;
        -1 == s3 && (s3 = r3.length - 1);
        let o3 = e3;
        for (; o3 >= r3[s3].size; ) o3 -= r3[s3].size, s3++;
        const l3 = r3[s3], c2 = l3.size;
        if (o3 + t3 <= c2) a3 = await pt(l3, o3, t3);
        else {
          const r4 = c2 - o3;
          a3 = new Uint8Array(t3), a3.set(await pt(l3, o3, r4)), a3.set(await i3.readUint8Array(e3 + r4, t3 - r4, n3), r4);
        }
        return i3.lastDiskNumber = Math.max(s3, i3.lastDiskNumber), a3;
      }
    };
    _t = class extends lt {
      constructor(e3, t3 = 4294967295) {
        super();
        const n3 = this;
        let i3, r3, a3;
        Object.assign(n3, { diskNumber: 0, diskOffset: 0, size: 0, maxSize: t3, availableSize: t3 });
        const s3 = new WritableStream({ async write(t4) {
          const { availableSize: s4 } = n3;
          if (a3) t4.length >= s4 ? (await o3(t4.slice(0, s4)), await l3(), n3.diskOffset += i3.size, n3.diskNumber++, a3 = null, await this.write(t4.slice(s4))) : await o3(t4);
          else {
            const { value: s5, done: o4 } = await e3.next();
            if (o4 && !s5) throw new Error("Writer iterator completed too soon");
            i3 = s5, i3.size = 0, i3.maxSize && (n3.maxSize = i3.maxSize), n3.availableSize = n3.maxSize, await wt(i3), r3 = s5.writable, a3 = r3.getWriter(), await this.write(t4);
          }
        }, async close() {
          await a3.ready, await l3();
        } });
        async function o3(e4) {
          const t4 = e4.length;
          t4 && (await a3.ready, await a3.write(e4), i3.size += t4, n3.size += t4, n3.availableSize -= t4);
        }
        async function l3() {
          r3.size = i3.size, await a3.close();
        }
        Object.defineProperty(n3, ot, { get: () => s3 });
      }
    };
    mt = "\0\u263A\u263B\u2665\u2666\u2663\u2660\u2022\u25D8\u25CB\u25D9\u2642\u2640\u266A\u266B\u263C\u25BA\u25C4\u2195\u203C\xB6\xA7\u25AC\u21A8\u2191\u2193\u2192\u2190\u221F\u2194\u25B2\u25BC !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~\u2302\xC7\xFC\xE9\xE2\xE4\xE0\xE5\xE7\xEA\xEB\xE8\xEF\xEE\xEC\xC4\xC5\xC9\xE6\xC6\xF4\xF6\xF2\xFB\xF9\xFF\xD6\xDC\xA2\xA3\xA5\u20A7\u0192\xE1\xED\xF3\xFA\xF1\xD1\xAA\xBA\xBF\u2310\xAC\xBD\xBC\xA1\xAB\xBB\u2591\u2592\u2593\u2502\u2524\u2561\u2562\u2556\u2555\u2563\u2551\u2557\u255D\u255C\u255B\u2510\u2514\u2534\u252C\u251C\u2500\u253C\u255E\u255F\u255A\u2554\u2569\u2566\u2560\u2550\u256C\u2567\u2568\u2564\u2565\u2559\u2558\u2552\u2553\u256B\u256A\u2518\u250C\u2588\u2584\u258C\u2590\u2580\u03B1\xDF\u0393\u03C0\u03A3\u03C3\xB5\u03C4\u03A6\u0398\u03A9\u03B4\u221E\u03C6\u03B5\u2229\u2261\xB1\u2265\u2264\u2320\u2321\xF7\u2248\xB0\u2219\xB7\u221A\u207F\xB2\u25A0 ".split("");
    gt = 256 == mt.length;
    xt = "filename";
    kt = "rawFilename";
    vt = "comment";
    St = "rawComment";
    zt = "uncompressedSize";
    At = "compressedSize";
    Ut = "offset";
    Dt = "diskNumberStart";
    Et = "lastModDate";
    Ft = "rawLastModDate";
    Tt = "lastAccessDate";
    Ot = "rawLastAccessDate";
    Ct = "creationDate";
    Wt = "rawCreationDate";
    jt = [xt, kt, At, zt, Et, Ft, vt, St, Tt, Ct, Ut, Dt, Dt, "internalFileAttribute", "internalFileAttributes", "externalFileAttribute", "externalFileAttributes", "msDosCompatible", "zip64", "encrypted", "version", "versionMadeBy", "zipCrypto", "directory", "executable", "bitFlag", "signature", "filenameUTF8", "commentUTF8", "compressionMethod", "extraField", "rawExtraField", "extraFieldZip64", "extraFieldUnicodePath", "extraFieldUnicodeComment", "extraFieldAES", "extraFieldNTFS", "extraFieldExtendedTimestamp"];
    Mt = class {
      constructor(e3) {
        jt.forEach(((t3) => this[t3] = e3[t3]));
      }
    };
    Lt = "File format is not recognized";
    Pt = "Zip64 extra field not found";
    Rt = "Compression method not supported";
    Bt = "Split zip file";
    It = "utf-8";
    Nt = "cp437";
    Vt = [[zt, g], [At, g], [Ut, g], [Dt, y]];
    qt = { [y]: { getValue: tn, bytes: 4 }, [g]: { getValue: nn, bytes: 8 } };
    Ht = class {
      constructor(e3, t3 = {}) {
        Object.assign(this, { reader: bt(e3), options: t3, config: F });
      }
      async *getEntriesGenerator(e3 = {}) {
        const t3 = this;
        let { reader: n3 } = t3;
        const { config: i3 } = t3;
        if (await wt(n3), n3.size !== S && n3.readUint8Array || (n3 = new ut(await new Response(n3.readable).blob()), await wt(n3)), n3.size < v) throw new Error(Lt);
        n3.chunkSize = (function(e4) {
          return Math.max(e4.chunkSize, 64);
        })(i3);
        const r3 = await (async function(e4, t4, n4, i4, r4) {
          const a4 = new Uint8Array(4);
          !(function(e5, t5, n5) {
            e5.setUint32(t5, n5, true);
          })(rn(a4), 0, t4);
          const s4 = i4 + r4;
          return await o4(i4) || await o4(Math.min(s4, n4));
          async function o4(t5) {
            const r5 = n4 - t5, s5 = await pt(e4, r5, t5);
            for (let e5 = s5.length - i4; e5 >= 0; e5--) if (s5[e5] == a4[0] && s5[e5 + 1] == a4[1] && s5[e5 + 2] == a4[2] && s5[e5 + 3] == a4[3]) return { offset: r5 + e5, buffer: s5.slice(e5, e5 + i4).buffer };
          }
        })(n3, 101010256, n3.size, v, 1048560);
        if (!r3) {
          throw 134695760 == tn(rn(await pt(n3, 0, 4))) ? new Error(Bt) : new Error("End of central directory not found");
        }
        const a3 = rn(r3);
        let s3 = tn(a3, 12), o3 = tn(a3, 16);
        const l3 = r3.offset, c2 = en(a3, 20), u2 = l3 + v + c2;
        let d2 = en(a3, 4);
        const f3 = n3.lastDiskNumber || 0;
        let h3 = en(a3, 6), _2 = en(a3, 8), w2 = 0, b3 = 0;
        if (o3 == g || s3 == g || _2 == y || h3 == y) {
          const e4 = rn(await pt(n3, r3.offset - 20, 20));
          if (117853008 == tn(e4, 0)) {
            o3 = nn(e4, 8);
            let t4 = await pt(n3, o3, 56, -1), i4 = rn(t4);
            const a4 = r3.offset - 20 - 56;
            if (tn(i4, 0) != k && o3 != a4) {
              const e5 = o3;
              o3 = a4, w2 = o3 - e5, t4 = await pt(n3, o3, 56, -1), i4 = rn(t4);
            }
            if (tn(i4, 0) != k) throw new Error("End of Zip64 central directory locator not found");
            d2 == y && (d2 = tn(i4, 16)), h3 == y && (h3 = tn(i4, 20)), _2 == y && (_2 = nn(i4, 32)), s3 == g && (s3 = nn(i4, 40)), o3 -= s3;
          }
        }
        if (o3 >= n3.size && (w2 = n3.size - o3 - s3 - v, o3 = n3.size - s3 - v), f3 != d2) throw new Error(Bt);
        if (o3 < 0) throw new Error(Lt);
        let p3 = 0, m3 = await pt(n3, o3, s3, h3), z3 = rn(m3);
        if (s3) {
          const e4 = r3.offset - s3;
          if (tn(z3, p3) != x && o3 != e4) {
            const t4 = o3;
            o3 = e4, w2 += o3 - t4, m3 = await pt(n3, o3, s3, h3), z3 = rn(m3);
          }
        }
        const A3 = r3.offset - o3 - (n3.lastDiskOffset || 0);
        if (s3 != A3 && A3 >= 0 && (s3 = A3, m3 = await pt(n3, o3, s3, h3), z3 = rn(m3)), o3 < 0 || o3 >= n3.size) throw new Error(Lt);
        const U3 = Qt(t3, e3, "filenameEncoding"), D2 = Qt(t3, e3, "commentEncoding");
        for (let r4 = 0; r4 < _2; r4++) {
          const a4 = new Kt(n3, i3, t3.options);
          if (tn(z3, p3) != x) throw new Error("Central directory header not found");
          Zt(a4, z3, p3 + 6);
          const s4 = Boolean(a4.bitFlag.languageEncodingFlag), o4 = p3 + 46, l4 = o4 + a4.filenameLength, c3 = l4 + a4.extraFieldLength, u3 = en(z3, p3 + 4), d3 = !(u3 >> 8), f4 = u3 >> 8 == 3, h4 = m3.subarray(o4, l4), g3 = en(z3, p3 + 32), y3 = c3 + g3, k3 = m3.subarray(c3, y3), v3 = s4, A4 = s4, E4 = tn(z3, p3 + 38), F3 = d3 && !(16 & ~$t(z3, p3 + 38)) || f4 && !(16384 & ~(E4 >> 16)) || h4.length && h4[h4.length - 1] == "/".charCodeAt(0), T3 = f4 && !(73 & ~(E4 >> 16)), O2 = tn(z3, p3 + 42) + w2;
          Object.assign(a4, { versionMadeBy: u3, msDosCompatible: d3, compressedSize: 0, uncompressedSize: 0, commentLength: g3, directory: F3, offset: O2, diskNumberStart: en(z3, p3 + 34), internalFileAttributes: en(z3, p3 + 36), externalFileAttributes: E4, rawFilename: h4, filenameUTF8: v3, commentUTF8: A4, rawExtraField: m3.subarray(l4, c3), executable: T3 }), a4.internalFileAttribute = a4.internalFileAttributes, a4.externalFileAttribute = a4.externalFileAttributes;
          const C2 = Qt(t3, e3, "decodeText") || yt, W2 = v3 ? It : U3 || Nt, j2 = A4 ? It : D2 || Nt;
          let M2 = C2(h4, W2);
          M2 === S && (M2 = yt(h4, W2));
          let L2 = C2(k3, j2);
          L2 === S && (L2 = yt(k3, j2)), Object.assign(a4, { rawComment: k3, filename: M2, comment: L2, directory: F3 || M2.endsWith("/") }), b3 = Math.max(O2, b3), Gt(a4, a4, z3, p3 + 6), a4.zipCrypto = a4.encrypted && !a4.extraFieldAES;
          const P2 = new Mt(a4);
          P2.getData = (e4, t4) => a4.getData(e4, P2, t4), p3 = y3;
          const { onprogress: R2 } = e3;
          if (R2) try {
            await R2(r4 + 1, _2, new Mt(a4));
          } catch (e4) {
          }
          yield P2;
        }
        const E3 = Qt(t3, e3, "extractPrependedData"), F2 = Qt(t3, e3, "extractAppendedData");
        return E3 && (t3.prependedData = b3 > 0 ? await pt(n3, 0, b3) : new Uint8Array()), t3.comment = c2 ? await pt(n3, l3 + v, c2) : new Uint8Array(), F2 && (t3.appendedData = u2 < n3.size ? await pt(n3, u2, n3.size - u2) : new Uint8Array()), true;
      }
      async getEntries(e3 = {}) {
        const t3 = [];
        for await (const n3 of this.getEntriesGenerator(e3)) t3.push(n3);
        return t3;
      }
      async close() {
      }
    };
    Kt = class {
      constructor(e3, t3, n3) {
        Object.assign(this, { reader: e3, config: t3, options: n3 });
      }
      async getData(e3, t3, n3 = {}) {
        const i3 = this, { reader: r3, offset: a3, diskNumberStart: s3, extraFieldAES: o3, compressionMethod: l3, config: c2, bitFlag: u2, signature: d2, rawLastModDate: f3, uncompressedSize: h3, compressedSize: _2 } = i3, w2 = t3.localDirectory = {}, b3 = rn(await pt(r3, a3, 30, s3));
        let p3 = Qt(i3, n3, "password"), m3 = Qt(i3, n3, "rawPassword");
        const g3 = Qt(i3, n3, "passThrough");
        if (p3 = p3 && p3.length && p3, m3 = m3 && m3.length && m3, o3 && 99 != o3.originalCompressionMethod) throw new Error(Rt);
        if (0 != l3 && 8 != l3 && !g3) throw new Error(Rt);
        if (67324752 != tn(b3, 0)) throw new Error("Local file header not found");
        Zt(w2, b3, 4), w2.rawExtraField = w2.extraFieldLength ? await pt(r3, a3 + 30 + w2.filenameLength, w2.extraFieldLength, s3) : new Uint8Array(), Gt(i3, w2, b3, 4, true), Object.assign(t3, { lastAccessDate: w2.lastAccessDate, creationDate: w2.creationDate });
        const y3 = i3.encrypted && w2.encrypted && !g3, x3 = y3 && !o3;
        if (g3 || (t3.zipCrypto = x3), y3) {
          if (!x3 && o3.strength === S) throw new Error("Encryption method not supported");
          if (!p3 && !m3) throw new Error("File contains encrypted entry");
        }
        const k3 = a3 + 30 + w2.filenameLength + w2.extraFieldLength, v3 = _2, z3 = r3.readable;
        Object.assign(z3, { diskNumberStart: s3, offset: k3, size: v3 });
        const U3 = Qt(i3, n3, "signal"), D2 = Qt(i3, n3, "checkPasswordOnly");
        D2 && (e3 = new WritableStream()), e3 = (function(e4) {
          e4.writable === S && typeof e4.next == A && (e4 = new _t(e4)), e4 instanceof WritableStream && (e4 = { writable: e4 });
          const { writable: t4 } = e4;
          return t4.size === S && (t4.size = 0), e4 instanceof _t || Object.assign(e4, { diskNumber: 0, diskOffset: 0, availableSize: 1 / 0, maxSize: 1 / 0 }), e4;
        })(e3), await wt(e3, g3 ? _2 : h3);
        const { writable: E3 } = e3, { onstart: F2, onprogress: T3, onend: O2 } = n3, C2 = { options: { codecType: Ve, password: p3, rawPassword: m3, zipCrypto: x3, encryptionStrength: o3 && o3.strength, signed: Qt(i3, n3, "checkSignature") && !g3, passwordVerification: x3 && (u2.dataDescriptor ? f3 >>> 8 & 255 : d2 >>> 24 & 255), signature: d2, compressed: 0 != l3 && !g3, encrypted: i3.encrypted && !g3, useWebWorkers: Qt(i3, n3, "useWebWorkers"), useCompressionStream: Qt(i3, n3, "useCompressionStream"), transferStreams: Qt(i3, n3, "transferStreams"), checkPasswordOnly: D2 }, config: c2, streamOptions: { signal: U3, size: v3, onstart: F2, onprogress: T3, onend: O2 } };
        let W2 = 0;
        try {
          ({ outputSize: W2 } = await rt({ readable: z3, writable: E3 }, C2));
        } catch (e4) {
          if (!D2 || e4.message != K) throw e4;
        } finally {
          const e4 = Qt(i3, n3, "preventClose");
          E3.size += W2, e4 || E3.locked || await E3.getWriter().close();
        }
        return D2 ? S : e3.getData ? e3.getData() : E3;
      }
    };
    T({ Inflate: function(e3) {
      const t3 = new m(), i3 = e3 && e3.chunkSize ? Math.floor(2 * e3.chunkSize) : 131072, r3 = new Uint8Array(i3);
      let a3 = false;
      t3.inflateInit(), t3.next_out = r3, this.append = function(e4, s3) {
        const o3 = [];
        let l3, c2, u2 = 0, d2 = 0, f3 = 0;
        if (0 !== e4.length) {
          t3.next_in_index = 0, t3.next_in = e4, t3.avail_in = e4.length;
          do {
            if (t3.next_out_index = 0, t3.avail_out = i3, 0 !== t3.avail_in || a3 || (t3.next_in_index = 0, a3 = true), l3 = t3.inflate(0), a3 && l3 === n) {
              if (0 !== t3.avail_in) throw new Error("inflating: bad input");
            } else if (0 !== l3 && 1 !== l3) throw new Error("inflating: " + t3.msg);
            if ((a3 || 1 === l3) && t3.avail_in === e4.length) throw new Error("inflating: bad input");
            t3.next_out_index && (t3.next_out_index === i3 ? o3.push(new Uint8Array(r3)) : o3.push(r3.subarray(0, t3.next_out_index))), f3 += t3.next_out_index, s3 && t3.next_in_index > 0 && t3.next_in_index != u2 && (s3(t3.next_in_index), u2 = t3.next_in_index);
          } while (t3.avail_in > 0 || 0 === t3.avail_out);
          return o3.length > 1 ? (c2 = new Uint8Array(f3), o3.forEach((function(e5) {
            c2.set(e5, d2), d2 += e5.length;
          }))) : c2 = o3[0] ? new Uint8Array(o3[0]) : new Uint8Array(), c2;
        }
      }, this.flush = function() {
        t3.inflateEnd();
      };
    } });
  }
});

// node_modules/foliate-js/epub.js
var epub_exports = {};
__export(epub_exports, {
  EPUB: () => EPUB
});
var NS, MIME, PREFIX, RELATORS, ONIX5, camel, normalizeWhitespace, filterAttribute, getAttributes, getElementText, childGetter, resolveURL, isExternal, pathRelative, pathDirname, replaceSeries, regexEscape, tidy, getPrefixes, getPropertyURL, getMetadata, parseNav, parseNCX, parseClock, _entries, _lastMediaOverlayItem, _sectionIndex, _audioIndex, _itemIndex, _audio, _volume, _rate, _state, _MediaOverlay_instances, loadSMIL_fn, activeAudio_get, activeItem_get, error_fn, highlight_fn, unhighlight_fn, play_fn, stop_fn, MediaOverlay, isUUID, getUUID, getIdentifier, deobfuscate, WebCryptoSHA1, deobfuscators, _uris, _decoders, _algorithms, Encryption, Resources, _cache, _children, _refCount, Loader, getHTMLFragment, getPageSpread, getDisplayOptions, _loader, _encryption, _EPUB_instances, loadXML_fn, EPUB;
var init_epub = __esm({
  "node_modules/foliate-js/epub.js"() {
    init_epubcfi();
    NS = {
      CONTAINER: "urn:oasis:names:tc:opendocument:xmlns:container",
      XHTML: "http://www.w3.org/1999/xhtml",
      OPF: "http://www.idpf.org/2007/opf",
      EPUB: "http://www.idpf.org/2007/ops",
      DC: "http://purl.org/dc/elements/1.1/",
      DCTERMS: "http://purl.org/dc/terms/",
      ENC: "http://www.w3.org/2001/04/xmlenc#",
      NCX: "http://www.daisy.org/z3986/2005/ncx/",
      XLINK: "http://www.w3.org/1999/xlink",
      SMIL: "http://www.w3.org/ns/SMIL"
    };
    MIME = {
      XML: "application/xml",
      NCX: "application/x-dtbncx+xml",
      XHTML: "application/xhtml+xml",
      HTML: "text/html",
      CSS: "text/css",
      SVG: "image/svg+xml",
      JS: /\/(x-)?(javascript|ecmascript)/
    };
    PREFIX = {
      a11y: "http://www.idpf.org/epub/vocab/package/a11y/#",
      dcterms: "http://purl.org/dc/terms/",
      marc: "http://id.loc.gov/vocabulary/",
      media: "http://www.idpf.org/epub/vocab/overlays/#",
      onix: "http://www.editeur.org/ONIX/book/codelists/current.html#",
      rendition: "http://www.idpf.org/vocab/rendition/#",
      schema: "http://schema.org/",
      xsd: "http://www.w3.org/2001/XMLSchema#",
      msv: "http://www.idpf.org/epub/vocab/structure/magazine/#",
      prism: "http://www.prismstandard.org/specifications/3.0/PRISM_CV_Spec_3.0.htm#"
    };
    RELATORS = {
      art: "artist",
      aut: "author",
      clr: "colorist",
      edt: "editor",
      ill: "illustrator",
      nrt: "narrator",
      trl: "translator",
      pbl: "publisher"
    };
    ONIX5 = {
      "02": "isbn",
      "06": "doi",
      "15": "isbn",
      "26": "doi",
      "34": "issn"
    };
    camel = (x3) => x3.toLowerCase().replace(/[-:](.)/g, (_2, g3) => g3.toUpperCase());
    normalizeWhitespace = (str) => str ? str.replace(/[\t\n\f\r ]+/g, " ").replace(/^[\t\n\f\r ]+/, "").replace(/[\t\n\f\r ]+$/, "") : "";
    filterAttribute = (attr, value, isList) => isList ? (el) => el.getAttribute(attr)?.split(/\s/)?.includes(value) : typeof value === "function" ? (el) => value(el.getAttribute(attr)) : (el) => el.getAttribute(attr) === value;
    getAttributes = (...xs) => (el) => el ? Object.fromEntries(xs.map((x3) => [camel(x3), el.getAttribute(x3)])) : null;
    getElementText = (el) => normalizeWhitespace(el?.textContent);
    childGetter = (doc, ns) => {
      const useNS = doc.lookupNamespaceURI(null) === ns || doc.lookupPrefix(ns);
      const f3 = useNS ? (el, name) => (el2) => el2.namespaceURI === ns && el2.localName === name : (el, name) => (el2) => el2.localName === name;
      return {
        $: (el, name) => [...el.children].find(f3(el, name)),
        $$: (el, name) => [...el.children].filter(f3(el, name)),
        $$$: useNS ? (el, name) => [...el.getElementsByTagNameNS(ns, name)] : (el, name) => [...el.getElementsByTagName(name)]
      };
    };
    resolveURL = (url, relativeTo) => {
      try {
        url = url.replace(/%2c/, ",");
        if (relativeTo.includes(":") && !relativeTo.startsWith("OEBPS")) return new URL(url, relativeTo);
        const root = "https://invalid.invalid/";
        const obj = new URL(url, root + relativeTo);
        obj.search = "";
        return decodeURI(obj.href.replace(root, ""));
      } catch (e3) {
        console.warn(e3);
        return url;
      }
    };
    isExternal = (uri) => /^(?!blob)\w+:/i.test(uri);
    pathRelative = (from, to) => {
      if (!from) return to;
      const as = from.replace(/\/$/, "").split("/");
      const bs = to.replace(/\/$/, "").split("/");
      const i3 = (as.length > bs.length ? as : bs).findIndex((_2, i4) => as[i4] !== bs[i4]);
      return i3 < 0 ? "" : Array(as.length - i3).fill("..").concat(bs.slice(i3)).join("/");
    };
    pathDirname = (str) => str.slice(0, str.lastIndexOf("/") + 1);
    replaceSeries = async (str, regex, f3) => {
      const matches = [];
      str.replace(regex, (...args) => (matches.push(args), null));
      const results = [];
      for (const args of matches) results.push(await f3(...args));
      return str.replace(regex, () => results.shift());
    };
    regexEscape = (str) => str.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
    tidy = (obj) => {
      for (const [key, val] of Object.entries(obj))
        if (val == null) delete obj[key];
        else if (Array.isArray(val)) {
          obj[key] = val.filter((x3) => x3).map((x3) => typeof x3 === "object" && !Array.isArray(x3) ? tidy(x3) : x3);
          if (!obj[key].length) delete obj[key];
          else if (obj[key].length === 1) obj[key] = obj[key][0];
        } else if (typeof val === "object") {
          obj[key] = tidy(val);
          if (!Object.keys(val).length) delete obj[key];
        }
      const keys = Object.keys(obj);
      if (keys.length === 1 && keys[0] === "name") return obj[keys[0]];
      return obj;
    };
    getPrefixes = (doc) => {
      const map = new Map(Object.entries(PREFIX));
      const value = doc.documentElement.getAttributeNS(NS.EPUB, "prefix") || doc.documentElement.getAttribute("prefix");
      if (value) for (const [, prefix, url] of value.matchAll(/(.+): +(.+)[ \t\r\n]*/g)) map.set(prefix, url);
      return map;
    };
    getPropertyURL = (value, prefixes) => {
      if (!value) return null;
      const [a3, b3] = value.split(":");
      const prefix = b3 ? a3 : null;
      const reference = b3 ? b3 : a3;
      const baseURL = prefixes.get(prefix);
      return baseURL ? baseURL + reference : null;
    };
    getMetadata = (opf) => {
      const { $: $2 } = childGetter(opf, NS.OPF);
      const $metadata = $2(opf.documentElement, "metadata");
      const els = Object.groupBy($metadata.children, (el) => el.namespaceURI === NS.DC ? "dc" : el.namespaceURI === NS.OPF && el.localName === "meta" ? el.hasAttribute("name") ? "legacyMeta" : "meta" : "");
      const baseLang = $metadata.getAttribute("xml:lang") ?? opf.documentElement.getAttribute("xml:lang") ?? "und";
      const prefixes = getPrefixes(opf);
      const parse2 = (el) => {
        const property = el.getAttribute("property");
        const scheme = el.getAttribute("scheme");
        return {
          property: getPropertyURL(property, prefixes) ?? property,
          scheme: getPropertyURL(scheme, prefixes) ?? scheme,
          lang: el.getAttribute("xml:lang"),
          value: getElementText(el),
          props: getProperties(el),
          // `opf:` attributes from EPUB 2 & EPUB 3.1 (removed in EPUB 3.2)
          attrs: Object.fromEntries(Array.from(el.attributes).filter((attr) => attr.namespaceURI === NS.OPF).map((attr) => [attr.localName, attr.value]))
        };
      };
      const refines = Map.groupBy(els.meta ?? [], (el) => el.getAttribute("refines"));
      const getProperties = (el) => {
        const els2 = refines.get(el ? "#" + el.getAttribute("id") : null);
        if (!els2) return null;
        return Object.groupBy(els2.map(parse2), (x3) => x3.property);
      };
      const dc = Object.fromEntries(Object.entries(Object.groupBy(els.dc || [], (el) => el.localName)).map(([name, els2]) => [name, els2.map(parse2)]));
      const properties = getProperties() ?? {};
      const legacyMeta = Object.fromEntries(els.legacyMeta?.map((el) => [el.getAttribute("name"), el.getAttribute("content")]) ?? []);
      const one = (x3) => x3?.[0]?.value;
      const prop = (x3, p3) => one(x3?.props?.[p3]);
      const makeLanguageMap = (x3) => {
        var _a;
        if (!x3) return null;
        const alts = x3.props?.["alternate-script"] ?? [];
        const altRep = x3.attrs["alt-rep"];
        if (!alts.length && (!x3.lang || x3.lang === baseLang) && !altRep) return x3.value;
        const map = { [x3.lang ?? baseLang]: x3.value };
        if (altRep) map[x3.attrs["alt-rep-lang"]] = altRep;
        for (const y3 of alts) map[_a = y3.lang] ?? (map[_a] = y3.value);
        return map;
      };
      const makeContributor = (x3) => x3 ? {
        name: makeLanguageMap(x3),
        sortAs: makeLanguageMap(x3.props?.["file-as"]?.[0]) ?? x3.attrs["file-as"],
        role: x3.props?.role?.filter((x4) => x4.scheme === PREFIX.marc + "relators")?.map((x4) => x4.value) ?? [x3.attrs.role],
        code: prop(x3, "term") ?? x3.attrs.term,
        scheme: prop(x3, "authority") ?? x3.attrs.authority
      } : null;
      const makeCollection = (x3) => ({
        name: makeLanguageMap(x3),
        // NOTE: webpub requires number but EPUB allows values like "2.2.1"
        position: one(x3.props?.["group-position"])
      });
      const makeAltIdentifier = (x3) => {
        const { value } = x3;
        if (/^urn:/i.test(value)) return value;
        if (/^doi:/i.test(value)) return `urn:${value}`;
        const type = x3.props?.["identifier-type"];
        if (!type) {
          const scheme = x3.attrs.scheme;
          if (!scheme) return value;
          if (/^(doi|isbn|uuid)$/i.test(scheme)) return `urn:${scheme}:${value}`;
          return { scheme, value };
        }
        if (type.scheme === PREFIX.onix + "codelist5") {
          const nid = ONIX5[type.value];
          if (nid) return `urn:${nid}:${value}`;
        }
        return value;
      };
      const belongsTo = Object.groupBy(
        properties["belongs-to-collection"] ?? [],
        (x3) => prop(x3, "collection-type") === "series" ? "series" : "collection"
      );
      const mainTitle = dc.title?.find((x3) => prop(x3, "title-type") === "main") ?? dc.title?.[0];
      const metadata = {
        identifier: getIdentifier(opf),
        title: makeLanguageMap(mainTitle),
        sortAs: makeLanguageMap(mainTitle?.props?.["file-as"]?.[0]) ?? mainTitle?.attrs?.["file-as"] ?? legacyMeta?.["calibre:title_sort"],
        subtitle: dc.title?.find((x3) => prop(x3, "title-type") === "subtitle")?.value,
        language: dc.language?.map((x3) => x3.value),
        description: one(dc.description),
        publisher: makeContributor(dc.publisher?.[0]),
        published: dc.date?.find((x3) => x3.attrs.event === "publication")?.value ?? one(dc.date),
        modified: one(properties[PREFIX.dcterms + "modified"]) ?? dc.date?.find((x3) => x3.attrs.event === "modification")?.value,
        subject: dc.subject?.map(makeContributor),
        belongsTo: {
          collection: belongsTo.collection?.map(makeCollection),
          series: belongsTo.series?.map(makeCollection) ?? legacyMeta?.["calibre:series"] ? {
            name: legacyMeta?.["calibre:series"],
            position: parseFloat(legacyMeta?.["calibre:series_index"])
          } : null
        },
        altIdentifier: dc.identifier?.map(makeAltIdentifier),
        source: dc.source?.map(makeAltIdentifier),
        // NOTE: not in webpub schema
        rights: one(dc.rights)
        // NOTE: not in webpub schema
      };
      const remapContributor = (defaultKey) => (x3) => {
        const keys = new Set(x3.role?.map((role) => RELATORS[role] ?? defaultKey));
        return [keys.size ? keys : [defaultKey], x3];
      };
      for (const [keys, val] of [].concat(
        dc.creator?.map(makeContributor)?.map(remapContributor("author")) ?? [],
        dc.contributor?.map(makeContributor)?.map(remapContributor("contributor")) ?? []
      ))
        for (const key of keys)
          if (metadata[key]) metadata[key].push(val);
          else metadata[key] = [val];
      tidy(metadata);
      if (metadata.altIdentifier === metadata.identifier)
        delete metadata.altIdentifier;
      const rendition = {};
      const media = {};
      for (const [key, val] of Object.entries(properties)) {
        if (key.startsWith(PREFIX.rendition))
          rendition[camel(key.replace(PREFIX.rendition, ""))] = one(val);
        else if (key.startsWith(PREFIX.media))
          media[camel(key.replace(PREFIX.media, ""))] = one(val);
      }
      if (media.duration) media.duration = parseClock(media.duration);
      return { metadata, rendition, media };
    };
    parseNav = (doc, resolve = (f3) => f3) => {
      const { $: $2, $$, $$$ } = childGetter(doc, NS.XHTML);
      const resolveHref = (href) => href ? decodeURI(resolve(href)) : null;
      const parseLI = (getType) => ($li) => {
        const $a = $2($li, "a") ?? $2($li, "span");
        const $ol = $2($li, "ol");
        const href = resolveHref($a?.getAttribute("href"));
        const label = getElementText($a) || $a?.getAttribute("title");
        const result = { label, href, subitems: parseOL($ol) };
        if (getType) result.type = $a?.getAttributeNS(NS.EPUB, "type")?.split(/\s/);
        return result;
      };
      const parseOL = ($ol, getType) => $ol ? $$($ol, "li").map(parseLI(getType)) : null;
      const parseNav2 = ($nav, getType) => parseOL($2($nav, "ol"), getType);
      const $$nav = $$$(doc, "nav");
      let toc = null, pageList = null, landmarks = null, others = [];
      for (const $nav of $$nav) {
        const type = $nav.getAttributeNS(NS.EPUB, "type")?.split(/\s/) ?? [];
        if (type.includes("toc")) toc ?? (toc = parseNav2($nav));
        else if (type.includes("page-list")) pageList ?? (pageList = parseNav2($nav));
        else if (type.includes("landmarks")) landmarks ?? (landmarks = parseNav2($nav, true));
        else others.push({
          label: getElementText($nav.firstElementChild),
          type,
          list: parseNav2($nav)
        });
      }
      return { toc, pageList, landmarks, others };
    };
    parseNCX = (doc, resolve = (f3) => f3) => {
      const { $: $2, $$ } = childGetter(doc, NS.NCX);
      const resolveHref = (href) => href ? decodeURI(resolve(href)) : null;
      const parseItem = (el) => {
        const $label = $2(el, "navLabel");
        const $content = $2(el, "content");
        const label = getElementText($label);
        const href = resolveHref($content.getAttribute("src"));
        if (el.localName === "navPoint") {
          const els = $$(el, "navPoint");
          return { label, href, subitems: els.length ? els.map(parseItem) : null };
        }
        return { label, href };
      };
      const parseList = (el, itemName) => $$(el, itemName).map(parseItem);
      const getSingle = (container, itemName) => {
        const $container = $2(doc.documentElement, container);
        return $container ? parseList($container, itemName) : null;
      };
      return {
        toc: getSingle("navMap", "navPoint"),
        pageList: getSingle("pageList", "pageTarget"),
        others: $$(doc.documentElement, "navList").map((el) => ({
          label: getElementText($2(el, "navLabel")),
          list: parseList(el, "navTarget")
        }))
      };
    };
    parseClock = (str) => {
      if (!str) return;
      const parts = str.split(":").map((x4) => parseFloat(x4));
      if (parts.length === 3) {
        const [h3, m3, s3] = parts;
        return h3 * 60 * 60 + m3 * 60 + s3;
      }
      if (parts.length === 2) {
        const [m3, s3] = parts;
        return m3 * 60 + s3;
      }
      const [x3, unit] = str.split(/(?=[^\d.])/);
      const n3 = parseFloat(x3);
      const f3 = unit === "h" ? 60 * 60 : unit === "min" ? 60 : unit === "ms" ? 1e-3 : 1;
      return n3 * f3;
    };
    MediaOverlay = class extends EventTarget {
      constructor(book, loadXML) {
        super();
        __privateAdd(this, _MediaOverlay_instances);
        __privateAdd(this, _entries);
        __privateAdd(this, _lastMediaOverlayItem);
        __privateAdd(this, _sectionIndex);
        __privateAdd(this, _audioIndex);
        __privateAdd(this, _itemIndex);
        __privateAdd(this, _audio);
        __privateAdd(this, _volume, 1);
        __privateAdd(this, _rate, 1);
        __privateAdd(this, _state);
        this.book = book;
        this.loadXML = loadXML;
      }
      async start(sectionIndex, filter3 = () => true) {
        __privateGet(this, _audio)?.pause();
        const section = this.book.sections[sectionIndex];
        const href = section?.id;
        if (!href) return;
        const { mediaOverlay } = section;
        if (!mediaOverlay) return this.start(sectionIndex + 1);
        __privateSet(this, _sectionIndex, sectionIndex);
        await __privateMethod(this, _MediaOverlay_instances, loadSMIL_fn).call(this, mediaOverlay);
        for (let i3 = 0; i3 < __privateGet(this, _entries).length; i3++) {
          const { items } = __privateGet(this, _entries)[i3];
          for (let j2 = 0; j2 < items.length; j2++) {
            if (items[j2].text.split("#")[0] === href && filter3(items[j2], j2, items))
              return __privateMethod(this, _MediaOverlay_instances, play_fn).call(this, i3, j2).catch((e3) => __privateMethod(this, _MediaOverlay_instances, error_fn).call(this, e3));
          }
        }
      }
      pause() {
        __privateSet(this, _state, "paused");
        __privateGet(this, _audio)?.pause();
      }
      resume() {
        __privateSet(this, _state, "playing");
        __privateGet(this, _audio)?.play().catch((e3) => __privateMethod(this, _MediaOverlay_instances, error_fn).call(this, e3));
      }
      stop() {
        __privateSet(this, _state, "stopped");
        __privateMethod(this, _MediaOverlay_instances, stop_fn).call(this);
      }
      prev() {
        if (__privateGet(this, _itemIndex) > 0) __privateMethod(this, _MediaOverlay_instances, play_fn).call(this, __privateGet(this, _audioIndex), __privateGet(this, _itemIndex) - 1);
        else if (__privateGet(this, _audioIndex) > 0) __privateMethod(this, _MediaOverlay_instances, play_fn).call(this, __privateGet(this, _audioIndex) - 1, __privateGet(this, _entries)[__privateGet(this, _audioIndex) - 1].items.length - 1);
        else if (__privateGet(this, _sectionIndex) > 0)
          this.start(__privateGet(this, _sectionIndex) - 1, (_2, i3, items) => i3 === items.length - 1);
      }
      next() {
        __privateMethod(this, _MediaOverlay_instances, play_fn).call(this, __privateGet(this, _audioIndex), __privateGet(this, _itemIndex) + 1);
      }
      setVolume(volume) {
        __privateSet(this, _volume, volume);
        if (__privateGet(this, _audio)) __privateGet(this, _audio).volume = volume;
      }
      setRate(rate) {
        __privateSet(this, _rate, rate);
        if (__privateGet(this, _audio)) __privateGet(this, _audio).playbackRate = rate;
      }
    };
    _entries = new WeakMap();
    _lastMediaOverlayItem = new WeakMap();
    _sectionIndex = new WeakMap();
    _audioIndex = new WeakMap();
    _itemIndex = new WeakMap();
    _audio = new WeakMap();
    _volume = new WeakMap();
    _rate = new WeakMap();
    _state = new WeakMap();
    _MediaOverlay_instances = new WeakSet();
    loadSMIL_fn = async function(item) {
      if (__privateGet(this, _lastMediaOverlayItem) === item) return;
      const doc = await this.loadXML(item.href);
      const resolve = (href) => href ? resolveURL(href, item.href) : null;
      const { $: $2, $$$ } = childGetter(doc, NS.SMIL);
      __privateSet(this, _audioIndex, -1);
      __privateSet(this, _itemIndex, -1);
      __privateSet(this, _entries, $$$(doc, "par").reduce((arr, $par) => {
        const text2 = resolve($2($par, "text")?.getAttribute("src"));
        const $audio = $2($par, "audio");
        if (!text2 || !$audio) return arr;
        const src = resolve($audio.getAttribute("src"));
        const begin = parseClock($audio.getAttribute("clipBegin"));
        const end = parseClock($audio.getAttribute("clipEnd"));
        const last = arr.at(-1);
        if (last?.src === src) last.items.push({ text: text2, begin, end });
        else arr.push({ src, items: [{ text: text2, begin, end }] });
        return arr;
      }, []));
      __privateSet(this, _lastMediaOverlayItem, item);
    };
    activeAudio_get = function() {
      return __privateGet(this, _entries)[__privateGet(this, _audioIndex)];
    };
    activeItem_get = function() {
      return __privateGet(this, _MediaOverlay_instances, activeAudio_get)?.items?.[__privateGet(this, _itemIndex)];
    };
    error_fn = function(e3) {
      console.error(e3);
      this.dispatchEvent(new CustomEvent("error", { detail: e3 }));
    };
    highlight_fn = function() {
      this.dispatchEvent(new CustomEvent("highlight", { detail: __privateGet(this, _MediaOverlay_instances, activeItem_get) }));
    };
    unhighlight_fn = function() {
      this.dispatchEvent(new CustomEvent("unhighlight", { detail: __privateGet(this, _MediaOverlay_instances, activeItem_get) }));
    };
    play_fn = async function(audioIndex, itemIndex) {
      __privateMethod(this, _MediaOverlay_instances, stop_fn).call(this);
      __privateSet(this, _audioIndex, audioIndex);
      __privateSet(this, _itemIndex, itemIndex);
      const src = __privateGet(this, _MediaOverlay_instances, activeAudio_get)?.src;
      if (!src || !__privateGet(this, _MediaOverlay_instances, activeItem_get)) return this.start(__privateGet(this, _sectionIndex) + 1);
      const url = URL.createObjectURL(await this.book.loadBlob(src));
      const audio = new Audio(url);
      __privateSet(this, _audio, audio);
      audio.volume = __privateGet(this, _volume);
      audio.playbackRate = __privateGet(this, _rate);
      audio.addEventListener("timeupdate", () => {
        if (audio.paused) return;
        const t3 = audio.currentTime;
        const { items } = __privateGet(this, _MediaOverlay_instances, activeAudio_get);
        if (t3 > __privateGet(this, _MediaOverlay_instances, activeItem_get)?.end) {
          __privateMethod(this, _MediaOverlay_instances, unhighlight_fn).call(this);
          if (__privateGet(this, _itemIndex) === items.length - 1) {
            __privateMethod(this, _MediaOverlay_instances, play_fn).call(this, __privateGet(this, _audioIndex) + 1, 0).catch((e3) => __privateMethod(this, _MediaOverlay_instances, error_fn).call(this, e3));
            return;
          }
        }
        const oldIndex = __privateGet(this, _itemIndex);
        while (items[__privateGet(this, _itemIndex) + 1]?.begin <= t3) __privateWrapper(this, _itemIndex)._++;
        if (__privateGet(this, _itemIndex) !== oldIndex) __privateMethod(this, _MediaOverlay_instances, highlight_fn).call(this);
      });
      audio.addEventListener("error", () => __privateMethod(this, _MediaOverlay_instances, error_fn).call(this, new Error(`Failed to load ${src}`)));
      audio.addEventListener("playing", () => __privateMethod(this, _MediaOverlay_instances, highlight_fn).call(this));
      audio.addEventListener("ended", () => {
        __privateMethod(this, _MediaOverlay_instances, unhighlight_fn).call(this);
        URL.revokeObjectURL(url);
        __privateSet(this, _audio, null);
        __privateMethod(this, _MediaOverlay_instances, play_fn).call(this, audioIndex + 1, 0).catch((e3) => __privateMethod(this, _MediaOverlay_instances, error_fn).call(this, e3));
      });
      if (__privateGet(this, _state) === "paused") {
        __privateMethod(this, _MediaOverlay_instances, highlight_fn).call(this);
        audio.currentTime = __privateGet(this, _MediaOverlay_instances, activeItem_get).begin ?? 0;
      } else audio.addEventListener("canplaythrough", () => {
        audio.currentTime = __privateGet(this, _MediaOverlay_instances, activeItem_get).begin ?? 0;
        __privateSet(this, _state, "playing");
        audio.play().catch((e3) => __privateMethod(this, _MediaOverlay_instances, error_fn).call(this, e3));
      }, { once: true });
    };
    stop_fn = function() {
      if (__privateGet(this, _audio)) {
        __privateGet(this, _audio).pause();
        URL.revokeObjectURL(__privateGet(this, _audio).src);
        __privateSet(this, _audio, null);
        __privateMethod(this, _MediaOverlay_instances, unhighlight_fn).call(this);
      }
    };
    isUUID = /([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})/;
    getUUID = (opf) => {
      for (const el of opf.getElementsByTagNameNS(NS.DC, "identifier")) {
        const [id] = getElementText(el).split(":").slice(-1);
        if (isUUID.test(id)) return id;
      }
      return "";
    };
    getIdentifier = (opf) => getElementText(
      opf.getElementById(opf.documentElement.getAttribute("unique-identifier")) ?? opf.getElementsByTagNameNS(NS.DC, "identifier")[0]
    );
    deobfuscate = async (key, length, blob) => {
      const array = new Uint8Array(await blob.slice(0, length).arrayBuffer());
      length = Math.min(length, array.length);
      for (var i3 = 0; i3 < length; i3++) array[i3] = array[i3] ^ key[i3 % key.length];
      return new Blob([array, blob.slice(length)], { type: blob.type });
    };
    WebCryptoSHA1 = async (str) => {
      const data = new TextEncoder().encode(str);
      const buffer = await globalThis.crypto.subtle.digest("SHA-1", data);
      return new Uint8Array(buffer);
    };
    deobfuscators = (sha1 = WebCryptoSHA1) => ({
      "http://www.idpf.org/2008/embedding": {
        key: (opf) => sha1(getIdentifier(opf).replaceAll(/[\u0020\u0009\u000d\u000a]/g, "")),
        decode: (key, blob) => deobfuscate(key, 1040, blob)
      },
      "http://ns.adobe.com/pdf/enc#RC": {
        key: (opf) => {
          const uuid = getUUID(opf).replaceAll("-", "");
          return Uint8Array.from({ length: 16 }, (_2, i3) => parseInt(uuid.slice(i3 * 2, i3 * 2 + 2), 16));
        },
        decode: (key, blob) => deobfuscate(key, 1024, blob)
      }
    });
    Encryption = class {
      constructor(algorithms) {
        __privateAdd(this, _uris, /* @__PURE__ */ new Map());
        __privateAdd(this, _decoders, /* @__PURE__ */ new Map());
        __privateAdd(this, _algorithms);
        __privateSet(this, _algorithms, algorithms);
      }
      async init(encryption, opf) {
        if (!encryption) return;
        const data = Array.from(
          encryption.getElementsByTagNameNS(NS.ENC, "EncryptedData"),
          (el) => ({
            algorithm: el.getElementsByTagNameNS(NS.ENC, "EncryptionMethod")[0]?.getAttribute("Algorithm"),
            uri: el.getElementsByTagNameNS(NS.ENC, "CipherReference")[0]?.getAttribute("URI")
          })
        );
        for (const { algorithm, uri } of data) {
          if (!__privateGet(this, _decoders).has(algorithm)) {
            const algo = __privateGet(this, _algorithms)[algorithm];
            if (!algo) {
              console.warn("Unknown encryption algorithm");
              continue;
            }
            const key = await algo.key(opf);
            __privateGet(this, _decoders).set(algorithm, (blob) => algo.decode(key, blob));
          }
          __privateGet(this, _uris).set(uri, algorithm);
        }
      }
      getDecoder(uri) {
        return __privateGet(this, _decoders).get(__privateGet(this, _uris).get(uri)) ?? ((x3) => x3);
      }
    };
    _uris = new WeakMap();
    _decoders = new WeakMap();
    _algorithms = new WeakMap();
    Resources = class {
      constructor({ opf, resolveHref }) {
        this.opf = opf;
        const { $: $2, $$, $$$ } = childGetter(opf, NS.OPF);
        const $manifest = $2(opf.documentElement, "manifest");
        const $spine = $2(opf.documentElement, "spine");
        const $$itemref = $$($spine, "itemref");
        this.manifest = $$($manifest, "item").map(getAttributes("href", "id", "media-type", "properties", "media-overlay")).map((item) => {
          item.href = resolveHref(item.href);
          item.properties = item.properties?.split(/\s/);
          return item;
        });
        this.spine = $$itemref.map(getAttributes("idref", "id", "linear", "properties")).map((item) => (item.properties = item.properties?.split(/\s/), item));
        this.pageProgressionDirection = $spine.getAttribute("page-progression-direction");
        this.navPath = this.getItemByProperty("nav")?.href;
        this.ncxPath = (this.getItemByID($spine.getAttribute("toc")) ?? this.manifest.find((item) => item.mediaType === MIME.NCX))?.href;
        const $guide = $2(opf.documentElement, "guide");
        if ($guide) this.guide = $$($guide, "reference").map(getAttributes("type", "title", "href")).map(({ type, title, href }) => ({
          label: title,
          type: type.split(/\s/),
          href: resolveHref(href)
        }));
        this.cover = this.getItemByProperty("cover-image") ?? this.getItemByID($$$(opf, "meta").find(filterAttribute("name", "cover"))?.getAttribute("content")) ?? this.manifest.find((item) => item.href.includes("cover") && item.mediaType.startsWith("image")) ?? this.getItemByHref(this.guide?.find((ref) => ref.type.includes("cover"))?.href);
        this.cfis = fromElements($$itemref);
      }
      getItemByID(id) {
        return this.manifest.find((item) => item.id === id);
      }
      getItemByHref(href) {
        return this.manifest.find((item) => item.href === href);
      }
      getItemByProperty(prop) {
        return this.manifest.find((item) => item.properties?.includes(prop));
      }
      resolveCFI(cfi) {
        const parts = parse(cfi);
        const top = (parts.parent ?? parts).shift();
        let $itemref = toElement(this.opf, top);
        if ($itemref && $itemref.nodeName !== "idref") {
          top.at(-1).id = null;
          $itemref = toElement(this.opf, top);
        }
        const idref = $itemref?.getAttribute("idref");
        const index = this.spine.findIndex((item) => item.idref === idref);
        const anchor = (doc) => toRange(doc, parts);
        return { index, anchor };
      }
    };
    Loader = class {
      constructor({ loadText, loadBlob, resources }) {
        __privateAdd(this, _cache, /* @__PURE__ */ new Map());
        __privateAdd(this, _children, /* @__PURE__ */ new Map());
        __privateAdd(this, _refCount, /* @__PURE__ */ new Map());
        __publicField(this, "allowScript", false);
        __publicField(this, "eventTarget", new EventTarget());
        this.loadText = loadText;
        this.loadBlob = loadBlob;
        this.manifest = resources.manifest;
        this.assets = resources.manifest;
      }
      async createURL(href, data, type, parent) {
        if (!data) return "";
        const detail = { data, type };
        Object.defineProperty(detail, "name", { value: href });
        const event = new CustomEvent("data", { detail });
        this.eventTarget.dispatchEvent(event);
        const newData = await event.detail.data;
        const newType = await event.detail.type;
        const url = URL.createObjectURL(new Blob([newData], { type: newType }));
        __privateGet(this, _cache).set(href, url);
        __privateGet(this, _refCount).set(href, 1);
        if (parent) {
          const childList = __privateGet(this, _children).get(parent);
          if (childList) childList.push(href);
          else __privateGet(this, _children).set(parent, [href]);
        }
        return url;
      }
      ref(href, parent) {
        const childList = __privateGet(this, _children).get(parent);
        if (!childList?.includes(href)) {
          __privateGet(this, _refCount).set(href, __privateGet(this, _refCount).get(href) + 1);
          if (childList) childList.push(href);
          else __privateGet(this, _children).set(parent, [href]);
        }
        return __privateGet(this, _cache).get(href);
      }
      unref(href) {
        if (!__privateGet(this, _refCount).has(href)) return;
        const count = __privateGet(this, _refCount).get(href) - 1;
        if (count < 1) {
          URL.revokeObjectURL(__privateGet(this, _cache).get(href));
          __privateGet(this, _cache).delete(href);
          __privateGet(this, _refCount).delete(href);
          const childList = __privateGet(this, _children).get(href);
          if (childList) while (childList.length) this.unref(childList.pop());
          __privateGet(this, _children).delete(href);
        } else __privateGet(this, _refCount).set(href, count);
      }
      // load manifest item, recursively loading all resources as needed
      async loadItem(item, parents = []) {
        if (!item) return null;
        const { href, mediaType } = item;
        const isScript = MIME.JS.test(item.mediaType);
        if (isScript && !this.allowScript) return null;
        const parent = parents.at(-1);
        if (__privateGet(this, _cache).has(href)) return this.ref(href, parent);
        const shouldReplace = (isScript || [MIME.XHTML, MIME.HTML, MIME.CSS, MIME.SVG].includes(mediaType)) && parents.every((p3) => p3 !== href);
        if (shouldReplace) return this.loadReplaced(item, parents);
        const tryLoadBlob = Promise.resolve().then(() => this.loadBlob(href));
        return this.createURL(href, tryLoadBlob, mediaType, parent);
      }
      async loadHref(href, base, parents = []) {
        if (isExternal(href)) return href;
        const path = resolveURL(href, base);
        const item = this.manifest.find((item2) => item2.href === path);
        if (!item) return href;
        return this.loadItem(item, parents.concat(base));
      }
      async loadReplaced(item, parents = []) {
        const { href, mediaType } = item;
        const parent = parents.at(-1);
        let str = "";
        try {
          str = await this.loadText(href);
        } catch (e3) {
          return this.createURL(href, Promise.reject(e3), mediaType, parent);
        }
        if (!str) return null;
        if ([MIME.XHTML, MIME.HTML, MIME.SVG].includes(mediaType)) {
          let doc = new DOMParser().parseFromString(str, mediaType);
          if (mediaType === MIME.XHTML && (doc.querySelector("parsererror") || !doc.documentElement?.namespaceURI)) {
            console.warn(doc.querySelector("parsererror")?.innerText ?? "Invalid XHTML");
            item.mediaType = MIME.HTML;
            doc = new DOMParser().parseFromString(str, item.mediaType);
          }
          if ([MIME.XHTML, MIME.SVG].includes(item.mediaType)) {
            let child = doc.firstChild;
            while (child instanceof ProcessingInstruction) {
              if (child.data) {
                const replacedData = await replaceSeries(
                  child.data,
                  /(?:^|\s*)(href\s*=\s*['"])([^'"]*)(['"])/i,
                  (_2, p1, p22, p3) => this.loadHref(p22, href, parents).then((p23) => `${p1}${p23}${p3}`)
                );
                child.replaceWith(doc.createProcessingInstruction(
                  child.target,
                  replacedData
                ));
              }
              child = child.nextSibling;
            }
          }
          const replace = async (el, attr) => el.setAttribute(
            attr,
            await this.loadHref(el.getAttribute(attr), href, parents)
          );
          for (const el of doc.querySelectorAll("link[href]")) await replace(el, "href");
          for (const el of doc.querySelectorAll("[src]")) await replace(el, "src");
          for (const el of doc.querySelectorAll("[poster]")) await replace(el, "poster");
          for (const el of doc.querySelectorAll("object[data]")) await replace(el, "data");
          for (const el of doc.querySelectorAll("[*|href]:not([href])"))
            el.setAttributeNS(NS.XLINK, "href", await this.loadHref(
              el.getAttributeNS(NS.XLINK, "href"),
              href,
              parents
            ));
          for (const el of doc.querySelectorAll("style"))
            if (el.textContent) el.textContent = await this.replaceCSS(el.textContent, href, parents);
          for (const el of doc.querySelectorAll("[style]"))
            el.setAttribute(
              "style",
              await this.replaceCSS(el.getAttribute("style"), href, parents)
            );
          const result2 = new XMLSerializer().serializeToString(doc);
          return this.createURL(href, result2, item.mediaType, parent);
        }
        const result = mediaType === MIME.CSS ? await this.replaceCSS(str, href, parents) : await this.replaceString(str, href, parents);
        return this.createURL(href, result, mediaType, parent);
      }
      async replaceCSS(str, href, parents = []) {
        const replacedUrls = await replaceSeries(
          str,
          /url\(\s*["']?([^'"\n]*?)\s*["']?\s*\)/gi,
          (_2, url) => this.loadHref(url, href, parents).then((url2) => `url("${url2}")`)
        );
        return replaceSeries(
          replacedUrls,
          /@import\s*["']([^"'\n]*?)["']/gi,
          (_2, url) => this.loadHref(url, href, parents).then((url2) => `@import "${url2}"`)
        );
      }
      // find & replace all possible relative paths for all assets without parsing
      replaceString(str, href, parents = []) {
        const assetMap = /* @__PURE__ */ new Map();
        const urls = this.assets.map((asset) => {
          if (asset.href === href) return;
          const relative = pathRelative(pathDirname(href), asset.href);
          const relativeEnc = encodeURI(relative);
          const rootRelative = "/" + asset.href;
          const rootRelativeEnc = encodeURI(rootRelative);
          const set = /* @__PURE__ */ new Set([relative, relativeEnc, rootRelative, rootRelativeEnc]);
          for (const url of set) assetMap.set(url, asset);
          return Array.from(set);
        }).flat().filter((x3) => x3);
        if (!urls.length) return str;
        const regex = new RegExp(urls.map(regexEscape).join("|"), "g");
        return replaceSeries(str, regex, async (match) => this.loadItem(
          assetMap.get(match.replace(/^\//, "")),
          parents.concat(href)
        ));
      }
      unloadItem(item) {
        this.unref(item?.href);
      }
      destroy() {
        for (const url of __privateGet(this, _cache).values()) URL.revokeObjectURL(url);
      }
    };
    _cache = new WeakMap();
    _children = new WeakMap();
    _refCount = new WeakMap();
    getHTMLFragment = (doc, id) => doc.getElementById(id) ?? doc.querySelector(`[name="${CSS.escape(id)}"]`);
    getPageSpread = (properties) => {
      for (const p3 of properties) {
        if (p3 === "page-spread-left" || p3 === "rendition:page-spread-left")
          return "left";
        if (p3 === "page-spread-right" || p3 === "rendition:page-spread-right")
          return "right";
        if (p3 === "rendition:page-spread-center") return "center";
      }
    };
    getDisplayOptions = (doc) => {
      if (!doc) return null;
      return {
        fixedLayout: getElementText(doc.querySelector('option[name="fixed-layout"]')),
        openToSpread: getElementText(doc.querySelector('option[name="open-to-spread"]'))
      };
    };
    EPUB = class {
      constructor({ loadText, loadBlob, getSize, sha1 }) {
        __privateAdd(this, _EPUB_instances);
        __publicField(this, "parser", new DOMParser());
        __privateAdd(this, _loader);
        __privateAdd(this, _encryption);
        this.loadText = loadText;
        this.loadBlob = loadBlob;
        this.getSize = getSize;
        __privateSet(this, _encryption, new Encryption(deobfuscators(sha1)));
      }
      async init() {
        var _a, _b;
        const $container = await __privateMethod(this, _EPUB_instances, loadXML_fn).call(this, "META-INF/container.xml");
        if (!$container) throw new Error("Failed to load container file");
        const opfs = Array.from(
          $container.getElementsByTagNameNS(NS.CONTAINER, "rootfile"),
          getAttributes("full-path", "media-type")
        ).filter((file) => file.mediaType === "application/oebps-package+xml");
        if (!opfs.length) throw new Error("No package document defined in container");
        const opfPath = opfs[0].fullPath;
        const opf = await __privateMethod(this, _EPUB_instances, loadXML_fn).call(this, opfPath);
        if (!opf) throw new Error("Failed to load package document");
        const $encryption = await __privateMethod(this, _EPUB_instances, loadXML_fn).call(this, "META-INF/encryption.xml");
        await __privateGet(this, _encryption).init($encryption, opf);
        this.resources = new Resources({
          opf,
          resolveHref: (url) => resolveURL(url, opfPath)
        });
        __privateSet(this, _loader, new Loader({
          loadText: this.loadText,
          loadBlob: (uri) => Promise.resolve(this.loadBlob(uri)).then(__privateGet(this, _encryption).getDecoder(uri)),
          resources: this.resources
        }));
        this.transformTarget = __privateGet(this, _loader).eventTarget;
        this.sections = this.resources.spine.map((spineItem, index) => {
          const { idref, linear, properties = [] } = spineItem;
          const item = this.resources.getItemByID(idref);
          if (!item) {
            console.warn(`Could not find item with ID "${idref}" in manifest`);
            return null;
          }
          return {
            id: item.href,
            load: () => __privateGet(this, _loader).loadItem(item),
            unload: () => __privateGet(this, _loader).unloadItem(item),
            createDocument: () => this.loadDocument(item),
            size: this.getSize(item.href),
            cfi: this.resources.cfis[index],
            linear,
            pageSpread: getPageSpread(properties),
            resolveHref: (href) => resolveURL(href, item.href),
            mediaOverlay: item.mediaOverlay ? this.resources.getItemByID(item.mediaOverlay) : null
          };
        }).filter((s3) => s3);
        const { navPath, ncxPath } = this.resources;
        if (navPath) try {
          const resolve = (url) => resolveURL(url, navPath);
          const nav = parseNav(await __privateMethod(this, _EPUB_instances, loadXML_fn).call(this, navPath), resolve);
          this.toc = nav.toc;
          this.pageList = nav.pageList;
          this.landmarks = nav.landmarks;
        } catch (e3) {
          console.warn(e3);
        }
        if (!this.toc && ncxPath) try {
          const resolve = (url) => resolveURL(url, ncxPath);
          const ncx = parseNCX(await __privateMethod(this, _EPUB_instances, loadXML_fn).call(this, ncxPath), resolve);
          this.toc = ncx.toc;
          this.pageList = ncx.pageList;
        } catch (e3) {
          console.warn(e3);
        }
        this.landmarks ?? (this.landmarks = this.resources.guide);
        const { metadata, rendition, media } = getMetadata(opf);
        this.metadata = metadata;
        this.rendition = rendition;
        this.media = media;
        this.dir = this.resources.pageProgressionDirection;
        const displayOptions = getDisplayOptions(
          await __privateMethod(this, _EPUB_instances, loadXML_fn).call(this, "META-INF/com.apple.ibooks.display-options.xml") ?? await __privateMethod(this, _EPUB_instances, loadXML_fn).call(this, "META-INF/com.kobobooks.display-options.xml")
        );
        if (displayOptions) {
          if (displayOptions.fixedLayout === "true")
            (_a = this.rendition).layout ?? (_a.layout = "pre-paginated");
          if (displayOptions.openToSpread === "false") (_b = this.sections.find((section) => section.linear !== "no")).pageSpread ?? (_b.pageSpread = this.dir === "rtl" ? "left" : "right");
        }
        return this;
      }
      async loadDocument(item) {
        const str = await this.loadText(item.href);
        return this.parser.parseFromString(str, item.mediaType);
      }
      getMediaOverlay() {
        return new MediaOverlay(this, __privateMethod(this, _EPUB_instances, loadXML_fn).bind(this));
      }
      resolveCFI(cfi) {
        return this.resources.resolveCFI(cfi);
      }
      resolveHref(href) {
        const [path, hash] = href.split("#");
        const item = this.resources.getItemByHref(decodeURI(path));
        if (!item) return null;
        const index = this.resources.spine.findIndex(({ idref }) => idref === item.id);
        const anchor = hash ? (doc) => getHTMLFragment(doc, hash) : () => 0;
        return { index, anchor };
      }
      splitTOCHref(href) {
        return href?.split("#") ?? [];
      }
      getTOCFragment(doc, id) {
        return doc.getElementById(id) ?? doc.querySelector(`[name="${CSS.escape(id)}"]`);
      }
      isExternal(uri) {
        return isExternal(uri);
      }
      async getCover() {
        const cover = this.resources?.cover;
        return cover?.href ? new Blob([await this.loadBlob(cover.href)], { type: cover.mediaType }) : null;
      }
      async getCalibreBookmarks() {
        const txt = await this.loadText("META-INF/calibre_bookmarks.txt");
        const magic = "encoding=json+base64:";
        if (txt?.startsWith(magic)) {
          const json = atob(txt.slice(magic.length));
          return JSON.parse(json);
        }
      }
      destroy() {
        __privateGet(this, _loader)?.destroy();
      }
    };
    _loader = new WeakMap();
    _encryption = new WeakMap();
    _EPUB_instances = new WeakSet();
    loadXML_fn = async function(uri) {
      const str = await this.loadText(uri);
      if (!str) return null;
      const doc = this.parser.parseFromString(str, MIME.XML);
      if (doc.querySelector("parsererror"))
        throw new Error(`XML parsing error: ${uri}
${doc.querySelector("parsererror").innerText}`);
      return doc;
    };
  }
});

// node_modules/foliate-js/comic-book.js
var comic_book_exports = {};
__export(comic_book_exports, {
  makeComicBook: () => makeComicBook
});
var makeComicBook;
var init_comic_book = __esm({
  "node_modules/foliate-js/comic-book.js"() {
    makeComicBook = async ({ entries, loadBlob, getSize, getComment }, file) => {
      const cache = /* @__PURE__ */ new Map();
      const urls = /* @__PURE__ */ new Map();
      const load = async (name) => {
        if (cache.has(name)) return cache.get(name);
        const src = URL.createObjectURL(await loadBlob(name));
        const page2 = URL.createObjectURL(
          new Blob([`<body style="margin: 0"><img src="${src}">`], { type: "text/html" })
        );
        urls.set(name, [src, page2]);
        cache.set(name, page2);
        return page2;
      };
      const unload = (name) => {
        urls.get(name)?.forEach?.((url) => URL.revokeObjectURL(url));
        urls.delete(name);
        cache.delete(name);
      };
      const exts = [".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp", ".svg", ".jxl", ".avif"];
      const files = entries.map((entry) => entry.filename).filter((name) => exts.some((ext) => name.endsWith(ext))).sort();
      if (!files.length) throw new Error("No supported image files in archive");
      const book = {};
      try {
        const jsonComment = JSON.parse(await getComment() || "");
        const info = jsonComment["ComicBookInfo/1.0"];
        if (info) {
          const year = info.publicationYear;
          const month = info.publicationMonth;
          const mm = month && month >= 1 && month <= 12 ? String(month).padStart(2, "0") : null;
          book.metadata = {
            title: info.title || file.name,
            publisher: info.publisher,
            language: info.language || info.lang,
            author: info.credits ? info.credits.map((c2) => `${c2.person} (${c2.role})`).join(", ") : "",
            published: year && month ? `${year}-${mm}` : void 0
          };
        } else {
          book.metadata = { title: file.name };
        }
      } catch {
        book.metadata = { title: file.name };
      }
      book.getCover = () => loadBlob(files[0]);
      book.sections = files.map((name) => ({
        id: name,
        load: () => load(name),
        unload: () => unload(name),
        size: getSize(name)
      }));
      book.toc = files.map((name) => ({ label: name, href: name }));
      book.rendition = { layout: "pre-paginated" };
      book.resolveHref = (href) => ({ index: book.sections.findIndex((s3) => s3.id === href) });
      book.splitTOCHref = (href) => [href, null];
      book.getTOCFragment = (doc) => doc.documentElement;
      book.destroy = () => {
        for (const arr of urls.values())
          for (const url of arr) URL.revokeObjectURL(url);
      };
      return book;
    };
  }
});

// node_modules/foliate-js/fb2.js
var fb2_exports = {};
__export(fb2_exports, {
  makeFB2: () => makeFB2
});
var normalizeWhitespace2, getElementText2, NS2, MIME2, STYLE, TABLE, POEM, SECTION, BODY, FB2Converter, parseXML, style, template, dataID, makeFB2;
var init_fb2 = __esm({
  "node_modules/foliate-js/fb2.js"() {
    normalizeWhitespace2 = (str) => str ? str.replace(/[\t\n\f\r ]+/g, " ").replace(/^[\t\n\f\r ]+/, "").replace(/[\t\n\f\r ]+$/, "") : "";
    getElementText2 = (el) => normalizeWhitespace2(el?.textContent);
    NS2 = {
      XLINK: "http://www.w3.org/1999/xlink",
      EPUB: "http://www.idpf.org/2007/ops"
    };
    MIME2 = {
      XML: "application/xml",
      XHTML: "application/xhtml+xml"
    };
    STYLE = {
      "strong": ["strong", "self"],
      "emphasis": ["em", "self"],
      "style": ["span", "self"],
      "a": "anchor",
      "strikethrough": ["s", "self"],
      "sub": ["sub", "self"],
      "sup": ["sup", "self"],
      "code": ["code", "self"],
      "image": "image"
    };
    TABLE = {
      "tr": ["tr", {
        "th": ["th", STYLE, ["colspan", "rowspan", "align", "valign"]],
        "td": ["td", STYLE, ["colspan", "rowspan", "align", "valign"]]
      }, ["align"]]
    };
    POEM = {
      "epigraph": ["blockquote"],
      "subtitle": ["h2", STYLE],
      "text-author": ["p", STYLE],
      "date": ["p", STYLE],
      "stanza": "stanza"
    };
    SECTION = {
      "title": ["header", {
        "p": ["h1", STYLE],
        "empty-line": ["br"]
      }],
      "epigraph": ["blockquote", "self"],
      "image": "image",
      "annotation": ["aside"],
      "section": ["section", "self"],
      "p": ["p", STYLE],
      "poem": ["blockquote", POEM],
      "subtitle": ["h2", STYLE],
      "cite": ["blockquote", "self"],
      "empty-line": ["br"],
      "table": ["table", TABLE],
      "text-author": ["p", STYLE]
    };
    POEM["epigraph"].push(SECTION);
    BODY = {
      "image": "image",
      "title": ["section", {
        "p": ["h1", STYLE],
        "empty-line": ["br"]
      }],
      "epigraph": ["section", SECTION],
      "section": ["section", SECTION]
    };
    FB2Converter = class {
      constructor(fb2) {
        this.fb2 = fb2;
        this.doc = document.implementation.createDocument(NS2.XHTML, "html");
        this.bins = new Map(Array.from(
          this.fb2.getElementsByTagName("binary"),
          (el) => [el.id, el]
        ));
      }
      getImageSrc(el) {
        const href = el.getAttributeNS(NS2.XLINK, "href");
        if (!href) return "data:,";
        const [, id] = href.split("#");
        if (!id) return href;
        const bin = this.bins.get(id);
        return bin ? `data:${bin.getAttribute("content-type")};base64,${bin.textContent}` : href;
      }
      image(node) {
        const el = this.doc.createElement("img");
        el.alt = node.getAttribute("alt");
        el.title = node.getAttribute("title");
        el.setAttribute("src", this.getImageSrc(node));
        return el;
      }
      anchor(node) {
        const el = this.convert(node, { "a": ["a", STYLE] });
        el.setAttribute("href", node.getAttributeNS(NS2.XLINK, "href"));
        if (node.getAttribute("type") === "note")
          el.setAttributeNS(NS2.EPUB, "epub:type", "noteref");
        return el;
      }
      stanza(node) {
        const el = this.convert(node, {
          "stanza": ["p", {
            "title": ["header", {
              "p": ["strong", STYLE],
              "empty-line": ["br"]
            }],
            "subtitle": ["p", STYLE]
          }]
        });
        for (const child of node.children) if (child.nodeName === "v") {
          el.append(this.doc.createTextNode(child.textContent));
          el.append(this.doc.createElement("br"));
        }
        return el;
      }
      convert(node, def) {
        if (node.nodeType === 3) return this.doc.createTextNode(node.textContent);
        if (node.nodeType === 4) return this.doc.createCDATASection(node.textContent);
        if (node.nodeType === 8) return this.doc.createComment(node.textContent);
        const d2 = def?.[node.nodeName];
        if (!d2) return null;
        if (typeof d2 === "string") return this[d2](node);
        const [name, opts, attrs] = d2;
        const el = this.doc.createElement(name);
        if (node.id) el.id = node.id;
        el.classList.add(node.nodeName);
        if (Array.isArray(attrs)) for (const attr of attrs) {
          const value = node.getAttribute(attr);
          if (value) el.setAttribute(attr, value);
        }
        const childDef = opts === "self" ? def : opts;
        let child = node.firstChild;
        while (child) {
          const childEl = this.convert(child, childDef);
          if (childEl) el.append(childEl);
          child = child.nextSibling;
        }
        return el;
      }
    };
    parseXML = async (blob) => {
      const buffer = await blob.arrayBuffer();
      const str = new TextDecoder("utf-8").decode(buffer);
      const parser2 = new DOMParser();
      const doc = parser2.parseFromString(str, MIME2.XML);
      const encoding = doc.xmlEncoding || str.match(/^<\?xml\s+version\s*=\s*["']1.\d+"\s+encoding\s*=\s*["']([A-Za-z0-9._-]*)["']/)?.[1];
      if (encoding && encoding.toLowerCase() !== "utf-8") {
        const str2 = new TextDecoder(encoding).decode(buffer);
        return parser2.parseFromString(str2, MIME2.XML);
      }
      return doc;
    };
    style = URL.createObjectURL(new Blob([`
@namespace epub "http://www.idpf.org/2007/ops";
body > img, section > img {
    display: block;
    margin: auto;
}
.title h1 {
    text-align: center;
}
body > section > .title, body.notesBodyType > .title {
    margin: 3em 0;
}
body.notesBodyType > section .title h1 {
    text-align: start;
}
body.notesBodyType > section .title {
    margin: 1em 0;
}
p {
    text-indent: 1em;
    margin: 0;
}
:not(p) + p, p:first-child {
    text-indent: 0;
}
.poem p {
    text-indent: 0;
    margin: 1em 0;
}
.text-author, .date {
    text-align: end;
}
.text-author:before {
    content: "\u2014";
}
table {
    border-collapse: collapse;
}
td, th {
    padding: .25em;
}
a[epub|type~="noteref"] {
    font-size: .75em;
    vertical-align: super;
}
body:not(.notesBodyType) > .title, body:not(.notesBodyType) > .epigraph {
    margin: 3em 0;
}
`], { type: "text/css" }));
    template = (html) => `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
    <head><link href="${style}" rel="stylesheet" type="text/css"/></head>
    <body>${html}</body>
</html>`;
    dataID = "data-foliate-id";
    makeFB2 = async (blob) => {
      const book = {};
      const doc = await parseXML(blob);
      const converter = new FB2Converter(doc);
      const $2 = (x3) => doc.querySelector(x3);
      const $$ = (x3) => [...doc.querySelectorAll(x3)];
      const getPerson = (el) => {
        const nick = getElementText2(el.querySelector("nickname"));
        if (nick) return nick;
        const first = getElementText2(el.querySelector("first-name"));
        const middle = getElementText2(el.querySelector("middle-name"));
        const last = getElementText2(el.querySelector("last-name"));
        const name = [first, middle, last].filter((x3) => x3).join(" ");
        const sortAs = last ? [last, [first, middle].filter((x3) => x3).join(" ")].join(", ") : null;
        return { name, sortAs };
      };
      const getDate = (el) => el?.getAttribute("value") ?? getElementText2(el);
      const annotation = $2("title-info annotation");
      book.metadata = {
        title: getElementText2($2("title-info book-title")),
        identifier: getElementText2($2("document-info id")),
        language: getElementText2($2("title-info lang")),
        author: $$("title-info author").map(getPerson),
        translator: $$("title-info translator").map(getPerson),
        contributor: $$("document-info author").map(getPerson).concat($$("document-info program-used").map(getElementText2)).map((x3) => Object.assign(
          typeof x3 === "string" ? { name: x3 } : x3,
          { role: "bkp" }
        )),
        publisher: getElementText2($2("publish-info publisher")),
        published: getDate($2("title-info date")),
        modified: getDate($2("document-info date")),
        description: annotation ? converter.convert(
          annotation,
          { annotation: ["div", SECTION] }
        ).innerHTML : null,
        subject: $$("title-info genre").map(getElementText2)
      };
      if ($2("coverpage image")) {
        const src = converter.getImageSrc($2("coverpage image"));
        book.getCover = () => fetch(src).then((res) => res.blob());
      } else book.getCover = () => null;
      const bodyData = Array.from(doc.querySelectorAll("body"), (body) => {
        const converted = converter.convert(body, { body: ["body", BODY] });
        return [Array.from(converted.children, (el) => {
          const ids = [el, ...el.querySelectorAll("[id]")].map((el2) => el2.id);
          return { el, ids };
        }), converted];
      });
      const urls = [];
      const sectionData = bodyData[0][0].map(({ el, ids }) => {
        const titles = Array.from(
          el.querySelectorAll(":scope > section > .title"),
          (el2, index) => {
            el2.setAttribute(dataID, index);
            return { title: getElementText2(el2), index };
          }
        );
        return { ids, titles, el };
      }).concat(bodyData.slice(1).map(([sections, body]) => {
        const ids = sections.map((s3) => s3.ids).flat();
        body.classList.add("notesBodyType");
        return { ids, el: body, linear: "no" };
      })).map(({ ids, titles, el, linear }) => {
        const str = template(el.outerHTML);
        const blob2 = new Blob([str], { type: MIME2.XHTML });
        const url = URL.createObjectURL(blob2);
        urls.push(url);
        const title = normalizeWhitespace2(
          el.querySelector(".title, .subtitle, p")?.textContent ?? (el.classList.contains("title") ? el.textContent : "")
        );
        return {
          ids,
          title,
          titles,
          load: () => url,
          createDocument: () => new DOMParser().parseFromString(str, MIME2.XHTML),
          // doo't count image data as it'd skew the size too much
          size: blob2.size - Array.from(
            el.querySelectorAll("[src]"),
            (el2) => el2.getAttribute("src")?.length ?? 0
          ).reduce((a3, b3) => a3 + b3, 0),
          linear
        };
      });
      const idMap = /* @__PURE__ */ new Map();
      book.sections = sectionData.map((section, index) => {
        const { ids, load, createDocument, size, linear } = section;
        for (const id of ids) if (id) idMap.set(id, index);
        return { id: index, load, createDocument, size, linear };
      });
      book.toc = sectionData.map(({ title, titles }, index) => {
        const id = index.toString();
        return {
          label: title,
          href: id,
          subitems: titles?.length ? titles.map(({ title: title2, index: index2 }) => ({
            label: title2,
            href: `${id}#${index2}`
          })) : null
        };
      }).filter((item) => item);
      book.resolveHref = (href) => {
        const [a3, b3] = href.split("#");
        return a3 ? { index: Number(a3), anchor: (doc2) => doc2.querySelector(`[${dataID}="${b3}"]`) } : { index: idMap.get(b3), anchor: (doc2) => doc2.getElementById(b3) };
      };
      book.splitTOCHref = (href) => href?.split("#")?.map((x3) => Number(x3)) ?? [];
      book.getTOCFragment = (doc2, id) => doc2.querySelector(`[${dataID}="${id}"]`);
      book.destroy = () => {
        for (const url of urls) URL.revokeObjectURL(url);
      };
      return book;
    };
  }
});

// node_modules/foliate-js/mobi.js
var mobi_exports = {};
__export(mobi_exports, {
  MOBI: () => MOBI,
  isMOBI: () => isMOBI
});
var unescapeHTML, MIME3, PDB_HEADER, PALMDOC_HEADER, MOBI_HEADER, KF8_HEADER, EXTH_HEADER, INDX_HEADER, TAGX_HEADER, HUFF_HEADER, CDIC_HEADER, FDST_HEADER, FONT_HEADER, MOBI_ENCODING, EXTH_RECORD_TYPE, MOBI_LANG, concatTypedArray, concatTypedArray3, decoder, getString, getUint, getStruct, getDecoder, getVarLen, getVarLenFromEnd, countBitsSet, countUnsetEnd, decompressPalmDOC, read32Bits, huffcdic, getIndexData, getNCX, getEXTH, getFont, isMOBI, _file, _offsets, PDB, _start, _resourceStart, _decoder, _encoder, _decompress, _removeTrailingEntries, _MOBI_instances, getHeaders_fn, setup_fn, MOBI, mbpPagebreakRegex, fileposRegex, getIndent, _resourceCache, _textCache, _cache2, _sections, _fileposList, _type, MOBI6, kindleResourceRegex, kindlePosRegex, parseResourceURI, parsePosURI, makePosURI, getFragmentSelector, replaceSeries2, getPageSpread2, _cache3, _fragmentOffsets, _fragmentSelectors, _tables, _sections2, _fullRawLength, _rawHead, _rawTail, _lastLoadedHead, _lastLoadedTail, _type2, _inlineMap, _KF8_instances, setFragmentSelector_fn, KF8;
var init_mobi = __esm({
  "node_modules/foliate-js/mobi.js"() {
    unescapeHTML = (str) => {
      if (!str) return "";
      const textarea = document.createElement("textarea");
      textarea.innerHTML = str;
      return textarea.value;
    };
    MIME3 = {
      XML: "application/xml",
      XHTML: "application/xhtml+xml",
      HTML: "text/html",
      CSS: "text/css",
      SVG: "image/svg+xml"
    };
    PDB_HEADER = {
      name: [0, 32, "string"],
      type: [60, 4, "string"],
      creator: [64, 4, "string"],
      numRecords: [76, 2, "uint"]
    };
    PALMDOC_HEADER = {
      compression: [0, 2, "uint"],
      numTextRecords: [8, 2, "uint"],
      recordSize: [10, 2, "uint"],
      encryption: [12, 2, "uint"]
    };
    MOBI_HEADER = {
      magic: [16, 4, "string"],
      length: [20, 4, "uint"],
      type: [24, 4, "uint"],
      encoding: [28, 4, "uint"],
      uid: [32, 4, "uint"],
      version: [36, 4, "uint"],
      titleOffset: [84, 4, "uint"],
      titleLength: [88, 4, "uint"],
      localeRegion: [94, 1, "uint"],
      localeLanguage: [95, 1, "uint"],
      resourceStart: [108, 4, "uint"],
      huffcdic: [112, 4, "uint"],
      numHuffcdic: [116, 4, "uint"],
      exthFlag: [128, 4, "uint"],
      trailingFlags: [240, 4, "uint"],
      indx: [244, 4, "uint"]
    };
    KF8_HEADER = {
      resourceStart: [108, 4, "uint"],
      fdst: [192, 4, "uint"],
      numFdst: [196, 4, "uint"],
      frag: [248, 4, "uint"],
      skel: [252, 4, "uint"],
      guide: [260, 4, "uint"]
    };
    EXTH_HEADER = {
      magic: [0, 4, "string"],
      length: [4, 4, "uint"],
      count: [8, 4, "uint"]
    };
    INDX_HEADER = {
      magic: [0, 4, "string"],
      length: [4, 4, "uint"],
      type: [8, 4, "uint"],
      idxt: [20, 4, "uint"],
      numRecords: [24, 4, "uint"],
      encoding: [28, 4, "uint"],
      language: [32, 4, "uint"],
      total: [36, 4, "uint"],
      ordt: [40, 4, "uint"],
      ligt: [44, 4, "uint"],
      numLigt: [48, 4, "uint"],
      numCncx: [52, 4, "uint"]
    };
    TAGX_HEADER = {
      magic: [0, 4, "string"],
      length: [4, 4, "uint"],
      numControlBytes: [8, 4, "uint"]
    };
    HUFF_HEADER = {
      magic: [0, 4, "string"],
      offset1: [8, 4, "uint"],
      offset2: [12, 4, "uint"]
    };
    CDIC_HEADER = {
      magic: [0, 4, "string"],
      length: [4, 4, "uint"],
      numEntries: [8, 4, "uint"],
      codeLength: [12, 4, "uint"]
    };
    FDST_HEADER = {
      magic: [0, 4, "string"],
      numEntries: [8, 4, "uint"]
    };
    FONT_HEADER = {
      flags: [8, 4, "uint"],
      dataStart: [12, 4, "uint"],
      keyLength: [16, 4, "uint"],
      keyStart: [20, 4, "uint"]
    };
    MOBI_ENCODING = {
      1252: "windows-1252",
      65001: "utf-8"
    };
    EXTH_RECORD_TYPE = {
      100: ["creator", "string", true],
      101: ["publisher"],
      103: ["description"],
      104: ["isbn"],
      105: ["subject", "string", true],
      106: ["date"],
      108: ["contributor", "string", true],
      109: ["rights"],
      110: ["subjectCode", "string", true],
      112: ["source", "string", true],
      113: ["asin"],
      121: ["boundary", "uint"],
      122: ["fixedLayout"],
      125: ["numResources", "uint"],
      126: ["originalResolution"],
      127: ["zeroGutter"],
      128: ["zeroMargin"],
      129: ["coverURI"],
      132: ["regionMagnification"],
      201: ["coverOffset", "uint"],
      202: ["thumbnailOffset", "uint"],
      503: ["title"],
      524: ["language", "string", true],
      527: ["pageProgressionDirection"]
    };
    MOBI_LANG = {
      1: [
        "ar",
        "ar-SA",
        "ar-IQ",
        "ar-EG",
        "ar-LY",
        "ar-DZ",
        "ar-MA",
        "ar-TN",
        "ar-OM",
        "ar-YE",
        "ar-SY",
        "ar-JO",
        "ar-LB",
        "ar-KW",
        "ar-AE",
        "ar-BH",
        "ar-QA"
      ],
      2: ["bg"],
      3: ["ca"],
      4: ["zh", "zh-TW", "zh-CN", "zh-HK", "zh-SG"],
      5: ["cs"],
      6: ["da"],
      7: ["de", "de-DE", "de-CH", "de-AT", "de-LU", "de-LI"],
      8: ["el"],
      9: [
        "en",
        "en-US",
        "en-GB",
        "en-AU",
        "en-CA",
        "en-NZ",
        "en-IE",
        "en-ZA",
        "en-JM",
        null,
        "en-BZ",
        "en-TT",
        "en-ZW",
        "en-PH"
      ],
      10: [
        "es",
        "es-ES",
        "es-MX",
        null,
        "es-GT",
        "es-CR",
        "es-PA",
        "es-DO",
        "es-VE",
        "es-CO",
        "es-PE",
        "es-AR",
        "es-EC",
        "es-CL",
        "es-UY",
        "es-PY",
        "es-BO",
        "es-SV",
        "es-HN",
        "es-NI",
        "es-PR"
      ],
      11: ["fi"],
      12: ["fr", "fr-FR", "fr-BE", "fr-CA", "fr-CH", "fr-LU", "fr-MC"],
      13: ["he"],
      14: ["hu"],
      15: ["is"],
      16: ["it", "it-IT", "it-CH"],
      17: ["ja"],
      18: ["ko"],
      19: ["nl", "nl-NL", "nl-BE"],
      20: ["no", "nb", "nn"],
      21: ["pl"],
      22: ["pt", "pt-BR", "pt-PT"],
      23: ["rm"],
      24: ["ro"],
      25: ["ru"],
      26: ["hr", null, "sr"],
      27: ["sk"],
      28: ["sq"],
      29: ["sv", "sv-SE", "sv-FI"],
      30: ["th"],
      31: ["tr"],
      32: ["ur"],
      33: ["id"],
      34: ["uk"],
      35: ["be"],
      36: ["sl"],
      37: ["et"],
      38: ["lv"],
      39: ["lt"],
      41: ["fa"],
      42: ["vi"],
      43: ["hy"],
      44: ["az"],
      45: ["eu"],
      46: ["hsb"],
      47: ["mk"],
      48: ["st"],
      49: ["ts"],
      50: ["tn"],
      52: ["xh"],
      53: ["zu"],
      54: ["af"],
      55: ["ka"],
      56: ["fo"],
      57: ["hi"],
      58: ["mt"],
      59: ["se"],
      62: ["ms"],
      63: ["kk"],
      65: ["sw"],
      67: ["uz", null, "uz-UZ"],
      68: ["tt"],
      69: ["bn"],
      70: ["pa"],
      71: ["gu"],
      72: ["or"],
      73: ["ta"],
      74: ["te"],
      75: ["kn"],
      76: ["ml"],
      77: ["as"],
      78: ["mr"],
      79: ["sa"],
      82: ["cy", "cy-GB"],
      83: ["gl", "gl-ES"],
      87: ["kok"],
      97: ["ne"],
      98: ["fy"]
    };
    concatTypedArray = (a3, b3) => {
      const result = new a3.constructor(a3.length + b3.length);
      result.set(a3);
      result.set(b3, a3.length);
      return result;
    };
    concatTypedArray3 = (a3, b3, c2) => {
      const result = new a3.constructor(a3.length + b3.length + c2.length);
      result.set(a3);
      result.set(b3, a3.length);
      result.set(c2, a3.length + b3.length);
      return result;
    };
    decoder = new TextDecoder();
    getString = (buffer) => decoder.decode(buffer);
    getUint = (buffer) => {
      if (!buffer) return;
      const l3 = buffer.byteLength;
      const func = l3 === 4 ? "getUint32" : l3 === 2 ? "getUint16" : "getUint8";
      return new DataView(buffer)[func](0);
    };
    getStruct = (def, buffer) => Object.fromEntries(Array.from(Object.entries(def)).map(([key, [start, len, type]]) => [
      key,
      (type === "string" ? getString : getUint)(buffer.slice(start, start + len))
    ]));
    getDecoder = (x3) => new TextDecoder(MOBI_ENCODING[x3]);
    getVarLen = (byteArray, i3 = 0) => {
      let value = 0, length = 0;
      for (const byte of byteArray.subarray(i3, i3 + 4)) {
        value = value << 7 | (byte & 127) >>> 0;
        length++;
        if (byte & 128) break;
      }
      return { value, length };
    };
    getVarLenFromEnd = (byteArray) => {
      let value = 0;
      for (const byte of byteArray.subarray(-4)) {
        if (byte & 128) value = 0;
        value = value << 7 | byte & 127;
      }
      return value;
    };
    countBitsSet = (x3) => {
      let count = 0;
      for (; x3 > 0; x3 = x3 >> 1) if ((x3 & 1) === 1) count++;
      return count;
    };
    countUnsetEnd = (x3) => {
      let count = 0;
      while ((x3 & 1) === 0) x3 = x3 >> 1, count++;
      return count;
    };
    decompressPalmDOC = (array) => {
      let output = [];
      for (let i3 = 0; i3 < array.length; i3++) {
        const byte = array[i3];
        if (byte === 0) output.push(0);
        else if (byte <= 8)
          for (const x3 of array.subarray(i3 + 1, (i3 += byte) + 1))
            output.push(x3);
        else if (byte <= 127) output.push(byte);
        else if (byte <= 191) {
          const bytes = byte << 8 | array[i3++ + 1];
          const distance = (bytes & 16383) >>> 3;
          const length = (bytes & 7) + 3;
          for (let j2 = 0; j2 < length; j2++)
            output.push(output[output.length - distance]);
        } else output.push(32, byte ^ 128);
      }
      return Uint8Array.from(output);
    };
    read32Bits = (byteArray, from) => {
      const startByte = from >> 3;
      const end = from + 32;
      const endByte = end >> 3;
      let bits = 0n;
      for (let i3 = startByte; i3 <= endByte; i3++)
        bits = bits << 8n | BigInt(byteArray[i3] ?? 0);
      return bits >> 8n - BigInt(end & 7) & 0xffffffffn;
    };
    huffcdic = async (mobi, loadRecord) => {
      const huffRecord = await loadRecord(mobi.huffcdic);
      const { magic, offset1, offset2 } = getStruct(HUFF_HEADER, huffRecord);
      if (magic !== "HUFF") throw new Error("Invalid HUFF record");
      const table1 = Array.from({ length: 256 }, (_2, i3) => offset1 + i3 * 4).map((offset3) => getUint(huffRecord.slice(offset3, offset3 + 4))).map((x3) => [x3 & 128, x3 & 31, x3 >>> 8]);
      const table2 = [null].concat(Array.from({ length: 32 }, (_2, i3) => offset2 + i3 * 8).map((offset3) => [
        getUint(huffRecord.slice(offset3, offset3 + 4)),
        getUint(huffRecord.slice(offset3 + 4, offset3 + 8))
      ]));
      const dictionary = [];
      for (let i3 = 1; i3 < mobi.numHuffcdic; i3++) {
        const record = await loadRecord(mobi.huffcdic + i3);
        const cdic = getStruct(CDIC_HEADER, record);
        if (cdic.magic !== "CDIC") throw new Error("Invalid CDIC record");
        const n3 = Math.min(1 << cdic.codeLength, cdic.numEntries - dictionary.length);
        const buffer = record.slice(cdic.length);
        for (let i4 = 0; i4 < n3; i4++) {
          const offset3 = getUint(buffer.slice(i4 * 2, i4 * 2 + 2));
          const x3 = getUint(buffer.slice(offset3, offset3 + 2));
          const length = x3 & 32767;
          const decompressed = x3 & 32768;
          const value = new Uint8Array(
            buffer.slice(offset3 + 2, offset3 + 2 + length)
          );
          dictionary.push([value, decompressed]);
        }
      }
      const decompress = (byteArray) => {
        let output = new Uint8Array();
        const bitLength = byteArray.byteLength * 8;
        for (let i3 = 0; i3 < bitLength; ) {
          const bits = Number(read32Bits(byteArray, i3));
          let [found, codeLength, value] = table1[bits >>> 24];
          if (!found) {
            while (bits >>> 32 - codeLength < table2[codeLength][0])
              codeLength += 1;
            value = table2[codeLength][1];
          }
          if ((i3 += codeLength) > bitLength) break;
          const code = value - (bits >>> 32 - codeLength);
          let [result, decompressed] = dictionary[code];
          if (!decompressed) {
            result = decompress(result);
            dictionary[code] = [result, true];
          }
          output = concatTypedArray(output, result);
        }
        return output;
      };
      return decompress;
    };
    getIndexData = async (indxIndex, loadRecord) => {
      const indxRecord = await loadRecord(indxIndex);
      const indx = getStruct(INDX_HEADER, indxRecord);
      if (indx.magic !== "INDX") throw new Error("Invalid INDX record");
      const decoder2 = getDecoder(indx.encoding);
      const tagxBuffer = indxRecord.slice(indx.length);
      const tagx = getStruct(TAGX_HEADER, tagxBuffer);
      if (tagx.magic !== "TAGX") throw new Error("Invalid TAGX section");
      const numTags = (tagx.length - 12) / 4;
      const tagTable = Array.from({ length: numTags }, (_2, i3) => new Uint8Array(tagxBuffer.slice(12 + i3 * 4, 12 + i3 * 4 + 4)));
      const cncx = {};
      let cncxRecordOffset = 0;
      for (let i3 = 0; i3 < indx.numCncx; i3++) {
        const record = await loadRecord(indxIndex + indx.numRecords + i3 + 1);
        const array = new Uint8Array(record);
        for (let pos = 0; pos < array.byteLength; ) {
          const index = pos;
          const { value, length } = getVarLen(array, pos);
          pos += length;
          const result = record.slice(pos, pos + value);
          pos += value;
          cncx[cncxRecordOffset + index] = decoder2.decode(result);
        }
        cncxRecordOffset += 65536;
      }
      const table = [];
      for (let i3 = 0; i3 < indx.numRecords; i3++) {
        const record = await loadRecord(indxIndex + 1 + i3);
        const array = new Uint8Array(record);
        const indx2 = getStruct(INDX_HEADER, record);
        if (indx2.magic !== "INDX") throw new Error("Invalid INDX record");
        for (let j2 = 0; j2 < indx2.numRecords; j2++) {
          const offsetOffset = indx2.idxt + 4 + 2 * j2;
          const offset2 = getUint(record.slice(offsetOffset, offsetOffset + 2));
          const length = getUint(record.slice(offset2, offset2 + 1));
          const name = getString(record.slice(offset2 + 1, offset2 + 1 + length));
          const tags = [];
          const startPos = offset2 + 1 + length;
          let controlByteIndex = 0;
          let pos = startPos + tagx.numControlBytes;
          for (const [tag, numValues, mask, end] of tagTable) {
            if (end & 1) {
              controlByteIndex++;
              continue;
            }
            const offset3 = startPos + controlByteIndex;
            const value = getUint(record.slice(offset3, offset3 + 1)) & mask;
            if (value === mask) {
              if (countBitsSet(mask) > 1) {
                const { value: value2, length: length2 } = getVarLen(array, pos);
                tags.push([tag, null, value2, numValues]);
                pos += length2;
              } else tags.push([tag, 1, null, numValues]);
            } else tags.push([tag, value >> countUnsetEnd(mask), null, numValues]);
          }
          const tagMap = {};
          for (const [tag, valueCount, valueBytes, numValues] of tags) {
            const values = [];
            if (valueCount != null) {
              for (let i4 = 0; i4 < valueCount * numValues; i4++) {
                const { value, length: length2 } = getVarLen(array, pos);
                values.push(value);
                pos += length2;
              }
            } else {
              let count = 0;
              while (count < valueBytes) {
                const { value, length: length2 } = getVarLen(array, pos);
                values.push(value);
                pos += length2;
                count += length2;
              }
            }
            tagMap[tag] = values;
          }
          table.push({ name, tagMap });
        }
      }
      return { table, cncx };
    };
    getNCX = async (indxIndex, loadRecord) => {
      const { table, cncx } = await getIndexData(indxIndex, loadRecord);
      const items = table.map(({ tagMap }, index) => ({
        index,
        offset: tagMap[1]?.[0],
        size: tagMap[2]?.[0],
        label: cncx[tagMap[3]] ?? "",
        headingLevel: tagMap[4]?.[0],
        pos: tagMap[6],
        parent: tagMap[21]?.[0],
        firstChild: tagMap[22]?.[0],
        lastChild: tagMap[23]?.[0]
      }));
      const getChildren = (item) => {
        if (item.firstChild == null) return item;
        item.children = items.filter((x3) => x3.parent === item.index).map(getChildren);
        return item;
      };
      return items.filter((item) => item.headingLevel === 0).map(getChildren);
    };
    getEXTH = (buf, encoding) => {
      const { magic, count } = getStruct(EXTH_HEADER, buf);
      if (magic !== "EXTH") throw new Error("Invalid EXTH header");
      const decoder2 = getDecoder(encoding);
      const results = {};
      let offset2 = 12;
      for (let i3 = 0; i3 < count; i3++) {
        const type = getUint(buf.slice(offset2, offset2 + 4));
        const length = getUint(buf.slice(offset2 + 4, offset2 + 8));
        if (type in EXTH_RECORD_TYPE) {
          const [name, typ, many] = EXTH_RECORD_TYPE[type];
          const data = buf.slice(offset2 + 8, offset2 + length);
          const value = typ === "uint" ? getUint(data) : decoder2.decode(data);
          if (many) {
            results[name] ?? (results[name] = []);
            results[name].push(value);
          } else results[name] = value;
        }
        offset2 += length;
      }
      return results;
    };
    getFont = async (buf, unzlib) => {
      const { flags, dataStart, keyLength, keyStart } = getStruct(FONT_HEADER, buf);
      const array = new Uint8Array(buf.slice(dataStart));
      if (flags & 2) {
        const bytes = keyLength === 16 ? 1024 : 1040;
        const key = new Uint8Array(buf.slice(keyStart, keyStart + keyLength));
        const length = Math.min(bytes, array.length);
        for (var i3 = 0; i3 < length; i3++) array[i3] = array[i3] ^ key[i3 % key.length];
      }
      if (flags & 1) try {
        return await unzlib(array);
      } catch (e3) {
        console.warn(e3);
        console.warn("Failed to decompress font");
      }
      return array;
    };
    isMOBI = async (file) => {
      const magic = getString(await file.slice(60, 68).arrayBuffer());
      return magic === "BOOKMOBI";
    };
    PDB = class {
      constructor() {
        __privateAdd(this, _file);
        __privateAdd(this, _offsets);
        __publicField(this, "pdb");
      }
      async open(file) {
        __privateSet(this, _file, file);
        const pdb = getStruct(PDB_HEADER, await file.slice(0, 78).arrayBuffer());
        this.pdb = pdb;
        const buffer = await file.slice(78, 78 + pdb.numRecords * 8).arrayBuffer();
        __privateSet(this, _offsets, Array.from(
          { length: pdb.numRecords },
          (_2, i3) => getUint(buffer.slice(i3 * 8, i3 * 8 + 4))
        ).map((x3, i3, a3) => [x3, a3[i3 + 1]]));
      }
      loadRecord(index) {
        const offsets = __privateGet(this, _offsets)[index];
        if (!offsets) throw new RangeError("Record index out of bounds");
        return __privateGet(this, _file).slice(...offsets).arrayBuffer();
      }
      async loadMagic(index) {
        const start = __privateGet(this, _offsets)[index][0];
        return getString(await __privateGet(this, _file).slice(start, start + 4).arrayBuffer());
      }
    };
    _file = new WeakMap();
    _offsets = new WeakMap();
    MOBI = class extends PDB {
      constructor({ unzlib }) {
        super();
        __privateAdd(this, _MOBI_instances);
        __privateAdd(this, _start, 0);
        __privateAdd(this, _resourceStart);
        __privateAdd(this, _decoder);
        __privateAdd(this, _encoder);
        __privateAdd(this, _decompress);
        __privateAdd(this, _removeTrailingEntries);
        this.unzlib = unzlib;
      }
      async open(file) {
        await super.open(file);
        this.headers = __privateMethod(this, _MOBI_instances, getHeaders_fn).call(this, await super.loadRecord(0));
        __privateSet(this, _resourceStart, this.headers.mobi.resourceStart);
        let isKF8 = this.headers.mobi.version >= 8;
        if (!isKF8) {
          const boundary = this.headers.exth?.boundary;
          if (boundary < 4294967295) try {
            this.headers = __privateMethod(this, _MOBI_instances, getHeaders_fn).call(this, await super.loadRecord(boundary));
            __privateSet(this, _start, boundary);
            isKF8 = true;
          } catch (e3) {
            console.warn(e3);
            console.warn("Failed to open KF8; falling back to MOBI");
          }
        }
        await __privateMethod(this, _MOBI_instances, setup_fn).call(this);
        return isKF8 ? new KF8(this).init() : new MOBI6(this).init();
      }
      decode(...args) {
        return __privateGet(this, _decoder).decode(...args);
      }
      encode(...args) {
        return __privateGet(this, _encoder).encode(...args);
      }
      loadRecord(index) {
        return super.loadRecord(__privateGet(this, _start) + index);
      }
      loadMagic(index) {
        return super.loadMagic(__privateGet(this, _start) + index);
      }
      loadText(index) {
        return this.loadRecord(index + 1).then((buf) => new Uint8Array(buf)).then(__privateGet(this, _removeTrailingEntries)).then(__privateGet(this, _decompress));
      }
      async loadResource(index) {
        const buf = await super.loadRecord(__privateGet(this, _resourceStart) + index);
        const magic = getString(buf.slice(0, 4));
        if (magic === "FONT") return getFont(buf, this.unzlib);
        if (magic === "VIDE" || magic === "AUDI") return buf.slice(12);
        return buf;
      }
      getNCX() {
        const index = this.headers.mobi.indx;
        if (index < 4294967295) return getNCX(index, this.loadRecord.bind(this));
      }
      getMetadata() {
        const { mobi, exth } = this.headers;
        return {
          identifier: mobi.uid.toString(),
          title: unescapeHTML(exth?.title || this.decode(mobi.title)),
          author: exth?.creator?.map(unescapeHTML),
          publisher: unescapeHTML(exth?.publisher),
          language: exth?.language ?? mobi.language,
          published: exth?.date,
          description: unescapeHTML(exth?.description),
          subject: exth?.subject?.map(unescapeHTML),
          rights: unescapeHTML(exth?.rights),
          contributor: exth?.contributor
        };
      }
      async getCover() {
        const { exth } = this.headers;
        const offset2 = exth?.coverOffset < 4294967295 ? exth?.coverOffset : exth?.thumbnailOffset < 4294967295 ? exth?.thumbnailOffset : null;
        if (offset2 != null) {
          const buf = await this.loadResource(offset2);
          return new Blob([buf]);
        }
      }
    };
    _start = new WeakMap();
    _resourceStart = new WeakMap();
    _decoder = new WeakMap();
    _encoder = new WeakMap();
    _decompress = new WeakMap();
    _removeTrailingEntries = new WeakMap();
    _MOBI_instances = new WeakSet();
    getHeaders_fn = function(buf) {
      const palmdoc = getStruct(PALMDOC_HEADER, buf);
      const mobi = getStruct(MOBI_HEADER, buf);
      if (mobi.magic !== "MOBI") throw new Error("Missing MOBI header");
      const { titleOffset, titleLength, localeLanguage, localeRegion } = mobi;
      mobi.title = buf.slice(titleOffset, titleOffset + titleLength);
      const lang = MOBI_LANG[localeLanguage];
      mobi.language = lang?.[localeRegion >> 2] ?? lang?.[0];
      const exth = mobi.exthFlag & 64 ? getEXTH(buf.slice(mobi.length + 16), mobi.encoding) : null;
      const kf8 = mobi.version >= 8 ? getStruct(KF8_HEADER, buf) : null;
      return { palmdoc, mobi, exth, kf8 };
    };
    setup_fn = async function() {
      const { palmdoc, mobi } = this.headers;
      __privateSet(this, _decoder, getDecoder(mobi.encoding));
      __privateSet(this, _encoder, new TextEncoder());
      const { compression } = palmdoc;
      __privateSet(this, _decompress, compression === 1 ? (f3) => f3 : compression === 2 ? decompressPalmDOC : compression === 17480 ? await huffcdic(mobi, this.loadRecord.bind(this)) : null);
      if (!__privateGet(this, _decompress)) throw new Error("Unknown compression type");
      const { trailingFlags } = mobi;
      const multibyte = trailingFlags & 1;
      const numTrailingEntries = countBitsSet(trailingFlags >>> 1);
      __privateSet(this, _removeTrailingEntries, (array) => {
        for (let i3 = 0; i3 < numTrailingEntries; i3++) {
          const length = getVarLenFromEnd(array);
          array = array.subarray(0, -length);
        }
        if (multibyte) {
          const length = (array[array.length - 1] & 3) + 1;
          array = array.subarray(0, -length);
        }
        return array;
      });
    };
    mbpPagebreakRegex = /<\s*(?:mbp:)?pagebreak[^>]*>/gi;
    fileposRegex = /<[^<>]+filepos=['"]{0,1}(\d+)[^<>]*>/gi;
    getIndent = (el) => {
      let x3 = 0;
      while (el) {
        const parent = el.parentElement;
        if (parent) {
          const tag = parent.tagName.toLowerCase();
          if (tag === "p") x3 += 1.5;
          else if (tag === "blockquote") x3 += 2;
        }
        el = parent;
      }
      return x3;
    };
    MOBI6 = class {
      constructor(mobi) {
        __publicField(this, "parser", new DOMParser());
        __publicField(this, "serializer", new XMLSerializer());
        __privateAdd(this, _resourceCache, /* @__PURE__ */ new Map());
        __privateAdd(this, _textCache, /* @__PURE__ */ new Map());
        __privateAdd(this, _cache2, /* @__PURE__ */ new Map());
        __privateAdd(this, _sections);
        __privateAdd(this, _fileposList, []);
        __privateAdd(this, _type, MIME3.HTML);
        this.mobi = mobi;
      }
      async init() {
        let array = new Uint8Array();
        for (let i3 = 0; i3 < this.mobi.headers.palmdoc.numTextRecords; i3++)
          array = concatTypedArray(array, await this.mobi.loadText(i3));
        const str = Array.from(
          new Uint8Array(array),
          (c2) => String.fromCharCode(c2)
        ).join("");
        __privateSet(this, _sections, [0].concat(Array.from(str.matchAll(mbpPagebreakRegex), (m3) => m3.index)).map((x3, i3, a3) => str.slice(x3, a3[i3 + 1])).map((str2) => Uint8Array.from(str2, (x3) => x3.charCodeAt(0))).map((raw) => ({ book: this, raw })).reduce((arr, x3) => {
          const last = arr[arr.length - 1];
          x3.start = last?.end ?? 0;
          x3.end = x3.start + x3.raw.byteLength;
          return arr.concat(x3);
        }, []));
        this.sections = __privateGet(this, _sections).map((section, index) => ({
          id: index,
          load: () => this.loadSection(section),
          createDocument: () => this.createDocument(section),
          size: section.end - section.start
        }));
        try {
          this.landmarks = await this.getGuide();
          const tocHref = this.landmarks.find(({ type }) => type?.includes("toc"))?.href;
          if (tocHref) {
            const { index } = this.resolveHref(tocHref);
            const doc = await this.sections[index].createDocument();
            let lastItem;
            let lastLevel = 0;
            let lastIndent = 0;
            const lastLevelOfIndent = /* @__PURE__ */ new Map();
            const lastParentOfLevel = /* @__PURE__ */ new Map();
            this.toc = Array.from(doc.querySelectorAll("a[filepos]")).reduce((arr, a3) => {
              const indent = getIndent(a3);
              const item = {
                label: a3.innerText?.trim() ?? "",
                href: `filepos:${a3.getAttribute("filepos")}`
              };
              const level = indent > lastIndent ? lastLevel + 1 : indent === lastIndent ? lastLevel : lastLevelOfIndent.get(indent) ?? Math.max(0, lastLevel - 1);
              if (level > lastLevel) {
                if (lastItem) {
                  lastItem.subitems ?? (lastItem.subitems = []);
                  lastItem.subitems.push(item);
                  lastParentOfLevel.set(level, lastItem);
                } else arr.push(item);
              } else {
                const parent = lastParentOfLevel.get(level);
                if (parent) parent.subitems.push(item);
                else arr.push(item);
              }
              lastItem = item;
              lastLevel = level;
              lastIndent = indent;
              lastLevelOfIndent.set(indent, level);
              return arr;
            }, []);
          }
        } catch (e3) {
          console.warn(e3);
        }
        __privateSet(this, _fileposList, [...new Set(
          Array.from(str.matchAll(fileposRegex), (m3) => m3[1])
        )].map((filepos) => ({ filepos, number: Number(filepos) })).sort((a3, b3) => a3.number - b3.number));
        this.metadata = this.mobi.getMetadata();
        this.getCover = this.mobi.getCover.bind(this.mobi);
        return this;
      }
      async getGuide() {
        const doc = await this.createDocument(__privateGet(this, _sections)[0]);
        return Array.from(doc.getElementsByTagName("reference"), (ref) => ({
          label: ref.getAttribute("title"),
          type: ref.getAttribute("type")?.split(/\s/),
          href: `filepos:${ref.getAttribute("filepos")}`
        }));
      }
      async loadResource(index) {
        if (__privateGet(this, _resourceCache).has(index)) return __privateGet(this, _resourceCache).get(index);
        const raw = await this.mobi.loadResource(index);
        const url = URL.createObjectURL(new Blob([raw]));
        __privateGet(this, _resourceCache).set(index, url);
        return url;
      }
      async loadRecindex(recindex) {
        return this.loadResource(Number(recindex) - 1);
      }
      async replaceResources(doc) {
        for (const img of doc.querySelectorAll("img[recindex]")) {
          const recindex = img.getAttribute("recindex");
          try {
            img.src = await this.loadRecindex(recindex);
          } catch {
            console.warn(`Failed to load image ${recindex}`);
          }
        }
        for (const media of doc.querySelectorAll("[mediarecindex]")) {
          const mediarecindex = media.getAttribute("mediarecindex");
          const recindex = media.getAttribute("recindex");
          try {
            media.src = await this.loadRecindex(mediarecindex);
            if (recindex) media.poster = await this.loadRecindex(recindex);
          } catch {
            console.warn(`Failed to load media ${mediarecindex}`);
          }
        }
        for (const a3 of doc.querySelectorAll("[filepos]")) {
          const filepos = a3.getAttribute("filepos");
          a3.href = `filepos:${filepos}`;
        }
      }
      async loadText(section) {
        if (__privateGet(this, _textCache).has(section)) return __privateGet(this, _textCache).get(section);
        const { raw } = section;
        const fileposList = __privateGet(this, _fileposList).filter(({ number }) => number >= section.start && number < section.end).map((obj) => ({ ...obj, offset: obj.number - section.start }));
        let arr = raw;
        if (fileposList.length) {
          arr = raw.subarray(0, fileposList[0].offset);
          fileposList.forEach(({ filepos, offset: offset2 }, i3) => {
            const next = fileposList[i3 + 1];
            const a3 = this.mobi.encode(`<a id="filepos${filepos}"></a>`);
            arr = concatTypedArray3(arr, a3, raw.subarray(offset2, next?.offset));
          });
        }
        const str = this.mobi.decode(arr).replaceAll(mbpPagebreakRegex, "");
        __privateGet(this, _textCache).set(section, str);
        return str;
      }
      async createDocument(section) {
        const str = await this.loadText(section);
        return this.parser.parseFromString(str, __privateGet(this, _type));
      }
      async loadSection(section) {
        if (__privateGet(this, _cache2).has(section)) return __privateGet(this, _cache2).get(section);
        const doc = await this.createDocument(section);
        const style2 = doc.createElement("style");
        doc.head.append(style2);
        style2.append(doc.createTextNode(`blockquote {
            margin-block-start: 0;
            margin-block-end: 0;
            margin-inline-start: 1em;
            margin-inline-end: 0;
        }`));
        await this.replaceResources(doc);
        const result = this.serializer.serializeToString(doc);
        const url = URL.createObjectURL(new Blob([result], { type: __privateGet(this, _type) }));
        __privateGet(this, _cache2).set(section, url);
        return url;
      }
      resolveHref(href) {
        const filepos = href.match(/filepos:(.*)/)[1];
        const number = Number(filepos);
        const index = __privateGet(this, _sections).findIndex((section) => section.end > number);
        const anchor = (doc) => doc.getElementById(`filepos${filepos}`);
        return { index, anchor };
      }
      splitTOCHref(href) {
        const filepos = href.match(/filepos:(.*)/)[1];
        const number = Number(filepos);
        const index = __privateGet(this, _sections).findIndex((section) => section.end > number);
        return [index, `filepos${filepos}`];
      }
      getTOCFragment(doc, id) {
        return doc.getElementById(id);
      }
      isExternal(uri) {
        return /^(?!blob|filepos)\w+:/i.test(uri);
      }
      destroy() {
        for (const url of __privateGet(this, _resourceCache).values()) URL.revokeObjectURL(url);
        for (const url of __privateGet(this, _cache2).values()) URL.revokeObjectURL(url);
      }
    };
    _resourceCache = new WeakMap();
    _textCache = new WeakMap();
    _cache2 = new WeakMap();
    _sections = new WeakMap();
    _fileposList = new WeakMap();
    _type = new WeakMap();
    kindleResourceRegex = /kindle:(flow|embed):(\w+)(?:\?mime=(\w+\/[-+.\w]+))?/;
    kindlePosRegex = /kindle:pos:fid:(\w+):off:(\w+)/;
    parseResourceURI = (str) => {
      const [resourceType, id, type] = str.match(kindleResourceRegex).slice(1);
      return { resourceType, id: parseInt(id, 32), type };
    };
    parsePosURI = (str) => {
      const [fid, off] = str.match(kindlePosRegex).slice(1);
      return { fid: parseInt(fid, 32), off: parseInt(off, 32) };
    };
    makePosURI = (fid = 0, off = 0) => `kindle:pos:fid:${fid.toString(32).toUpperCase().padStart(4, "0")}:off:${off.toString(32).toUpperCase().padStart(10, "0")}`;
    getFragmentSelector = (str) => {
      const match = str.match(/\s(id|name|aid)\s*=\s*['"]([^'"]*)['"]/i);
      if (!match) return;
      const [, attr, value] = match;
      return `[${attr}="${CSS.escape(value)}"]`;
    };
    replaceSeries2 = async (str, regex, f3) => {
      const matches = [];
      str.replace(regex, (...args) => (matches.push(args), null));
      const results = [];
      for (const args of matches) results.push(await f3(...args));
      return str.replace(regex, () => results.shift());
    };
    getPageSpread2 = (properties) => {
      for (const p3 of properties) {
        if (p3 === "page-spread-left" || p3 === "rendition:page-spread-left")
          return "left";
        if (p3 === "page-spread-right" || p3 === "rendition:page-spread-right")
          return "right";
        if (p3 === "rendition:page-spread-center") return "center";
      }
    };
    KF8 = class {
      constructor(mobi) {
        __privateAdd(this, _KF8_instances);
        __publicField(this, "parser", new DOMParser());
        __publicField(this, "serializer", new XMLSerializer());
        __privateAdd(this, _cache3, /* @__PURE__ */ new Map());
        __privateAdd(this, _fragmentOffsets, /* @__PURE__ */ new Map());
        __privateAdd(this, _fragmentSelectors, /* @__PURE__ */ new Map());
        __privateAdd(this, _tables, {});
        __privateAdd(this, _sections2);
        __privateAdd(this, _fullRawLength);
        __privateAdd(this, _rawHead, new Uint8Array());
        __privateAdd(this, _rawTail, new Uint8Array());
        __privateAdd(this, _lastLoadedHead, -1);
        __privateAdd(this, _lastLoadedTail, -1);
        __privateAdd(this, _type2, MIME3.XHTML);
        __privateAdd(this, _inlineMap, /* @__PURE__ */ new Map());
        this.mobi = mobi;
      }
      async init() {
        const loadRecord = this.mobi.loadRecord.bind(this.mobi);
        const { kf8 } = this.mobi.headers;
        try {
          const fdstBuffer = await loadRecord(kf8.fdst);
          const fdst = getStruct(FDST_HEADER, fdstBuffer);
          if (fdst.magic !== "FDST") throw new Error("Missing FDST record");
          const fdstTable = Array.from(
            { length: fdst.numEntries },
            (_2, i3) => 12 + i3 * 8
          ).map((offset2) => [
            getUint(fdstBuffer.slice(offset2, offset2 + 4)),
            getUint(fdstBuffer.slice(offset2 + 4, offset2 + 8))
          ]);
          __privateGet(this, _tables).fdstTable = fdstTable;
          __privateSet(this, _fullRawLength, fdstTable[fdstTable.length - 1][1]);
        } catch {
        }
        const skelTable = (await getIndexData(kf8.skel, loadRecord)).table.map(({ name, tagMap }, index) => ({
          index,
          name,
          numFrag: tagMap[1][0],
          offset: tagMap[6][0],
          length: tagMap[6][1]
        }));
        const fragData = await getIndexData(kf8.frag, loadRecord);
        const fragTable = fragData.table.map(({ name, tagMap }) => ({
          insertOffset: parseInt(name),
          selector: fragData.cncx[tagMap[2][0]],
          index: tagMap[4][0],
          offset: tagMap[6][0],
          length: tagMap[6][1]
        }));
        __privateGet(this, _tables).skelTable = skelTable;
        __privateGet(this, _tables).fragTable = fragTable;
        __privateSet(this, _sections2, skelTable.reduce((arr, skel) => {
          const last = arr[arr.length - 1];
          const fragStart = last?.fragEnd ?? 0, fragEnd = fragStart + skel.numFrag;
          const frags = fragTable.slice(fragStart, fragEnd);
          const length = skel.length + frags.map((f3) => f3.length).reduce((a3, b3) => a3 + b3);
          const totalLength = (last?.totalLength ?? 0) + length;
          return arr.concat({ skel, frags, fragEnd, length, totalLength });
        }, []));
        const resources = await this.getResourcesByMagic(["RESC", "PAGE"]);
        const pageSpreads = /* @__PURE__ */ new Map();
        if (resources.RESC) {
          const buf = await this.mobi.loadRecord(resources.RESC);
          const str = this.mobi.decode(buf.slice(16)).replace(/\0/g, "");
          const index = str.search(/\?>/);
          const xmlStr = `<package>${str.slice(index)}</package>`;
          const opf = this.parser.parseFromString(xmlStr, MIME3.XML);
          for (const $itemref of opf.querySelectorAll("spine > itemref")) {
            const i3 = parseInt($itemref.getAttribute("skelid"));
            pageSpreads.set(i3, getPageSpread2(
              $itemref.getAttribute("properties")?.split(" ") ?? []
            ));
          }
        }
        this.sections = __privateGet(this, _sections2).map((section, index) => section.frags.length ? {
          id: index,
          load: () => this.loadSection(section),
          createDocument: () => this.createDocument(section),
          size: section.length,
          pageSpread: pageSpreads.get(index)
        } : { linear: "no" });
        try {
          const ncx = await this.mobi.getNCX();
          const map = ({ label, pos, children }) => {
            const [fid, off] = pos;
            const href = makePosURI(fid, off);
            const arr = __privateGet(this, _fragmentOffsets).get(fid);
            if (arr) arr.push(off);
            else __privateGet(this, _fragmentOffsets).set(fid, [off]);
            return { label: unescapeHTML(label), href, subitems: children?.map(map) };
          };
          this.toc = ncx?.map(map);
          this.landmarks = await this.getGuide();
        } catch (e3) {
          console.warn(e3);
        }
        const { exth } = this.mobi.headers;
        this.dir = exth.pageProgressionDirection;
        this.rendition = {
          layout: exth.fixedLayout === "true" ? "pre-paginated" : "reflowable",
          viewport: Object.fromEntries(exth.originalResolution?.split("x")?.slice(0, 2)?.map((x3, i3) => [i3 ? "height" : "width", x3]) ?? [])
        };
        this.metadata = this.mobi.getMetadata();
        this.getCover = this.mobi.getCover.bind(this.mobi);
        return this;
      }
      // is this really the only way of getting to RESC, PAGE, etc.?
      async getResourcesByMagic(keys) {
        const results = {};
        const start = this.mobi.headers.kf8.resourceStart;
        const end = this.mobi.pdb.numRecords;
        for (let i3 = start; i3 < end; i3++) {
          try {
            const magic = await this.mobi.loadMagic(i3);
            const match = keys.find((key) => key === magic);
            if (match) results[match] = i3;
          } catch {
          }
        }
        return results;
      }
      async getGuide() {
        const index = this.mobi.headers.kf8.guide;
        if (index < 4294967295) {
          const loadRecord = this.mobi.loadRecord.bind(this.mobi);
          const { table, cncx } = await getIndexData(index, loadRecord);
          return table.map(({ name, tagMap }) => ({
            label: cncx[tagMap[1][0]] ?? "",
            type: name?.split(/\s/),
            href: makePosURI(tagMap[6]?.[0] ?? tagMap[3]?.[0])
          }));
        }
      }
      async loadResourceBlob(str) {
        const { resourceType, id, type } = parseResourceURI(str);
        const raw = resourceType === "flow" ? await this.loadFlow(id) : await this.mobi.loadResource(id - 1);
        const result = [MIME3.XHTML, MIME3.HTML, MIME3.CSS, MIME3.SVG].includes(type) ? await this.replaceResources(this.mobi.decode(raw)) : raw;
        const doc = type === MIME3.SVG ? this.parser.parseFromString(result, type) : null;
        return [
          new Blob([result], { type }),
          // SVG wrappers need to be inlined
          // as browsers don't allow external resources when loading SVG as an image
          doc?.getElementsByTagNameNS("http://www.w3.org/2000/svg", "image")?.length ? doc.documentElement : null
        ];
      }
      async loadResource(str) {
        if (__privateGet(this, _cache3).has(str)) return __privateGet(this, _cache3).get(str);
        const [blob, inline] = await this.loadResourceBlob(str);
        const url = inline ? str : URL.createObjectURL(blob);
        if (inline) __privateGet(this, _inlineMap).set(url, inline);
        __privateGet(this, _cache3).set(str, url);
        return url;
      }
      replaceResources(str) {
        const regex = new RegExp(kindleResourceRegex, "g");
        return replaceSeries2(str, regex, this.loadResource.bind(this));
      }
      // NOTE: there doesn't seem to be a way to access text randomly?
      // how to know the decompressed size of the records without decompressing?
      // 4096 is just the maximum size
      async loadRaw(start, end) {
        const distanceHead = end - __privateGet(this, _rawHead).length;
        const distanceEnd = __privateGet(this, _fullRawLength) == null ? Infinity : __privateGet(this, _fullRawLength) - __privateGet(this, _rawTail).length - start;
        if (distanceHead < 0 || distanceHead < distanceEnd) {
          while (__privateGet(this, _rawHead).length < end) {
            const index = ++__privateWrapper(this, _lastLoadedHead)._;
            const data = await this.mobi.loadText(index);
            __privateSet(this, _rawHead, concatTypedArray(__privateGet(this, _rawHead), data));
          }
          return __privateGet(this, _rawHead).slice(start, end);
        }
        while (__privateGet(this, _fullRawLength) - __privateGet(this, _rawTail).length > start) {
          const index = this.mobi.headers.palmdoc.numTextRecords - 1 - ++__privateWrapper(this, _lastLoadedTail)._;
          const data = await this.mobi.loadText(index);
          __privateSet(this, _rawTail, concatTypedArray(data, __privateGet(this, _rawTail)));
        }
        const rawTailStart = __privateGet(this, _fullRawLength) - __privateGet(this, _rawTail).length;
        return __privateGet(this, _rawTail).slice(start - rawTailStart, end - rawTailStart);
      }
      loadFlow(index) {
        if (index < 4294967295)
          return this.loadRaw(...__privateGet(this, _tables).fdstTable[index]);
      }
      async loadText(section) {
        const { skel, frags, length } = section;
        const raw = await this.loadRaw(skel.offset, skel.offset + length);
        let skeleton = raw.slice(0, skel.length);
        for (const frag of frags) {
          const insertOffset = frag.insertOffset - skel.offset;
          const offset2 = skel.length + frag.offset;
          const fragRaw = raw.slice(offset2, offset2 + frag.length);
          skeleton = concatTypedArray3(
            skeleton.slice(0, insertOffset),
            fragRaw,
            skeleton.slice(insertOffset)
          );
          const offsets = __privateGet(this, _fragmentOffsets).get(frag.index);
          if (offsets) for (const offset3 of offsets) {
            const str = this.mobi.decode(fragRaw).slice(offset3);
            const selector = getFragmentSelector(str);
            __privateMethod(this, _KF8_instances, setFragmentSelector_fn).call(this, frag.index, offset3, selector);
          }
        }
        return this.mobi.decode(skeleton);
      }
      async createDocument(section) {
        const str = await this.loadText(section);
        return this.parser.parseFromString(str, __privateGet(this, _type2));
      }
      async loadSection(section) {
        if (__privateGet(this, _cache3).has(section)) return __privateGet(this, _cache3).get(section);
        const str = await this.loadText(section);
        const replaced = await this.replaceResources(str);
        let doc = this.parser.parseFromString(replaced, __privateGet(this, _type2));
        if (doc.querySelector("parsererror") || !doc.documentElement?.namespaceURI) {
          __privateSet(this, _type2, MIME3.HTML);
          doc = this.parser.parseFromString(replaced, __privateGet(this, _type2));
        }
        for (const [url2, node] of __privateGet(this, _inlineMap)) {
          for (const el of doc.querySelectorAll(`img[src="${url2}"]`))
            el.replaceWith(node);
        }
        const url = URL.createObjectURL(
          new Blob([this.serializer.serializeToString(doc)], { type: __privateGet(this, _type2) })
        );
        __privateGet(this, _cache3).set(section, url);
        return url;
      }
      getIndexByFID(fid) {
        return __privateGet(this, _sections2).findIndex((section) => section.frags.some((frag) => frag.index === fid));
      }
      async resolveHref(href) {
        const { fid, off } = parsePosURI(href);
        const index = this.getIndexByFID(fid);
        if (index < 0) return;
        const saved = __privateGet(this, _fragmentSelectors).get(fid)?.get(off);
        if (saved) return { index, anchor: (doc) => doc.querySelector(saved) };
        const { skel, frags } = __privateGet(this, _sections2)[index];
        const frag = frags.find((frag2) => frag2.index === fid);
        const offset2 = skel.offset + skel.length + frag.offset;
        const fragRaw = await this.loadRaw(offset2, offset2 + frag.length);
        const str = this.mobi.decode(fragRaw).slice(off);
        const selector = getFragmentSelector(str);
        __privateMethod(this, _KF8_instances, setFragmentSelector_fn).call(this, fid, off, selector);
        const anchor = (doc) => doc.querySelector(selector);
        return { index, anchor };
      }
      splitTOCHref(href) {
        const pos = parsePosURI(href);
        const index = this.getIndexByFID(pos.fid);
        return [index, pos];
      }
      getTOCFragment(doc, { fid, off }) {
        const selector = __privateGet(this, _fragmentSelectors).get(fid)?.get(off);
        return doc.querySelector(selector);
      }
      isExternal(uri) {
        return /^(?!blob|kindle)\w+:/i.test(uri);
      }
      destroy() {
        for (const url of __privateGet(this, _cache3).values()) URL.revokeObjectURL(url);
      }
    };
    _cache3 = new WeakMap();
    _fragmentOffsets = new WeakMap();
    _fragmentSelectors = new WeakMap();
    _tables = new WeakMap();
    _sections2 = new WeakMap();
    _fullRawLength = new WeakMap();
    _rawHead = new WeakMap();
    _rawTail = new WeakMap();
    _lastLoadedHead = new WeakMap();
    _lastLoadedTail = new WeakMap();
    _type2 = new WeakMap();
    _inlineMap = new WeakMap();
    _KF8_instances = new WeakSet();
    setFragmentSelector_fn = function(id, offset2, selector) {
      const map = __privateGet(this, _fragmentSelectors).get(id);
      if (map) map.set(offset2, selector);
      else {
        const map2 = /* @__PURE__ */ new Map();
        __privateGet(this, _fragmentSelectors).set(id, map2);
        map2.set(offset2, selector);
      }
    };
  }
});

// node_modules/foliate-js/vendor/fflate.js
var fflate_exports = {};
__export(fflate_exports, {
  unzlibSync: () => A2
});
function A2(r3, a3) {
  return E2(r3.subarray((e3 = r3, n3 = a3 && a3.dictionary, (8 != (15 & e3[0]) || e3[0] >> 4 > 7 || (e3[0] << 8 | e3[1]) % 31) && T2(6, "invalid zlib data"), (e3[1] >> 5 & 1) == +!n3 && T2(6, "invalid zlib data: " + (32 & e3[1] ? "need" : "unexpected") + " dictionary"), 2 + (e3[1] >> 3 & 4)), -4), { i: 2 }, a3 && a3.out, a3 && a3.dictionary);
  var e3, n3;
}
var r2, a2, e2, n2, i2, t2, f2, o2, v2, l2, w2, u2, c2, d2, b2, s2, h2, y2, g2, p2, k2, m2, x2, T2, E2, z2, U2;
var init_fflate = __esm({
  "node_modules/foliate-js/vendor/fflate.js"() {
    r2 = Uint8Array;
    a2 = Uint16Array;
    e2 = Int32Array;
    n2 = new r2([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0, 0, 0, 0]);
    i2 = new r2([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 0, 0]);
    t2 = new r2([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
    f2 = function(r3, n3) {
      for (var i3 = new a2(31), t3 = 0; t3 < 31; ++t3) i3[t3] = n3 += 1 << r3[t3 - 1];
      var f3 = new e2(i3[30]);
      for (t3 = 1; t3 < 30; ++t3) for (var o3 = i3[t3]; o3 < i3[t3 + 1]; ++o3) f3[o3] = o3 - i3[t3] << 5 | t3;
      return { b: i3, r: f3 };
    };
    o2 = f2(n2, 2);
    v2 = o2.b;
    l2 = o2.r;
    v2[28] = 258, l2[258] = 28;
    for (u2 = f2(i2, 0).b, c2 = new a2(32768), d2 = 0; d2 < 32768; ++d2) {
      w2 = (43690 & d2) >> 1 | (21845 & d2) << 1;
      w2 = (61680 & (w2 = (52428 & w2) >> 2 | (13107 & w2) << 2)) >> 4 | (3855 & w2) << 4, c2[d2] = ((65280 & w2) >> 8 | (255 & w2) << 8) >> 1;
    }
    b2 = function(r3, e3, n3) {
      for (var i3 = r3.length, t3 = 0, f3 = new a2(e3); t3 < i3; ++t3) r3[t3] && ++f3[r3[t3] - 1];
      var o3, v3 = new a2(e3);
      for (t3 = 1; t3 < e3; ++t3) v3[t3] = v3[t3 - 1] + f3[t3 - 1] << 1;
      if (n3) {
        o3 = new a2(1 << e3);
        var l3 = 15 - e3;
        for (t3 = 0; t3 < i3; ++t3) if (r3[t3]) for (var u2 = t3 << 4 | r3[t3], d2 = e3 - r3[t3], w2 = v3[r3[t3] - 1]++ << d2, b3 = w2 | (1 << d2) - 1; w2 <= b3; ++w2) o3[c2[w2] >> l3] = u2;
      } else for (o3 = new a2(i3), t3 = 0; t3 < i3; ++t3) r3[t3] && (o3[t3] = c2[v3[r3[t3] - 1]++] >> 15 - r3[t3]);
      return o3;
    };
    s2 = new r2(288);
    for (d2 = 0; d2 < 144; ++d2) s2[d2] = 8;
    for (d2 = 144; d2 < 256; ++d2) s2[d2] = 9;
    for (d2 = 256; d2 < 280; ++d2) s2[d2] = 7;
    for (d2 = 280; d2 < 288; ++d2) s2[d2] = 8;
    h2 = new r2(32);
    for (d2 = 0; d2 < 32; ++d2) h2[d2] = 5;
    y2 = b2(s2, 9, 1);
    g2 = b2(h2, 5, 1);
    p2 = function(r3) {
      for (var a3 = r3[0], e3 = 1; e3 < r3.length; ++e3) r3[e3] > a3 && (a3 = r3[e3]);
      return a3;
    };
    k2 = function(r3, a3, e3) {
      var n3 = a3 / 8 | 0;
      return (r3[n3] | r3[n3 + 1] << 8) >> (7 & a3) & e3;
    };
    m2 = function(r3, a3) {
      var e3 = a3 / 8 | 0;
      return (r3[e3] | r3[e3 + 1] << 8 | r3[e3 + 2] << 16) >> (7 & a3);
    };
    x2 = ["unexpected EOF", "invalid block type", "invalid length/literal", "invalid distance", "stream finished", "no stream handler", , "no callback", "invalid UTF-8 data", "extra field too long", "date not in range 1980-2099", "filename too long", "stream finishing", "invalid zip data"];
    T2 = function(r3, a3, e3) {
      var n3 = new Error(a3 || x2[r3]);
      if (n3.code = r3, Error.captureStackTrace && Error.captureStackTrace(n3, T2), !e3) throw n3;
      return n3;
    };
    E2 = function(a3, e3, f3, o3) {
      var l3 = a3.length, c2 = o3 ? o3.length : 0;
      if (!l3 || e3.f && !e3.l) return f3 || new r2(0);
      var d2 = !f3, w2 = d2 || 2 != e3.i, s3 = e3.i;
      d2 && (f3 = new r2(3 * l3));
      var h3 = function(a4) {
        var e4 = f3.length;
        if (a4 > e4) {
          var n3 = new r2(Math.max(2 * e4, a4));
          n3.set(f3), f3 = n3;
        }
      }, x3 = e3.f || 0, E3 = e3.p || 0, z3 = e3.b || 0, A3 = e3.l, U3 = e3.d, D2 = e3.m, F2 = e3.n, M2 = 8 * l3;
      do {
        if (!A3) {
          x3 = k2(a3, E3, 1);
          var S2 = k2(a3, E3 + 1, 3);
          if (E3 += 3, !S2) {
            var I2 = a3[(N2 = 4 + ((E3 + 7) / 8 | 0)) - 4] | a3[N2 - 3] << 8, O2 = N2 + I2;
            if (O2 > l3) {
              s3 && T2(0);
              break;
            }
            w2 && h3(z3 + I2), f3.set(a3.subarray(N2, O2), z3), e3.b = z3 += I2, e3.p = E3 = 8 * O2, e3.f = x3;
            continue;
          }
          if (1 == S2) A3 = y2, U3 = g2, D2 = 9, F2 = 5;
          else if (2 == S2) {
            var j2 = k2(a3, E3, 31) + 257, q2 = k2(a3, E3 + 10, 15) + 4, B2 = j2 + k2(a3, E3 + 5, 31) + 1;
            E3 += 14;
            for (var C2 = new r2(B2), G2 = new r2(19), H2 = 0; H2 < q2; ++H2) G2[t2[H2]] = k2(a3, E3 + 3 * H2, 7);
            E3 += 3 * q2;
            var J2 = p2(G2), K2 = (1 << J2) - 1, L2 = b2(G2, J2, 1);
            for (H2 = 0; H2 < B2; ) {
              var N2, P2 = L2[k2(a3, E3, K2)];
              if (E3 += 15 & P2, (N2 = P2 >> 4) < 16) C2[H2++] = N2;
              else {
                var Q2 = 0, R2 = 0;
                for (16 == N2 ? (R2 = 3 + k2(a3, E3, 3), E3 += 2, Q2 = C2[H2 - 1]) : 17 == N2 ? (R2 = 3 + k2(a3, E3, 7), E3 += 3) : 18 == N2 && (R2 = 11 + k2(a3, E3, 127), E3 += 7); R2--; ) C2[H2++] = Q2;
              }
            }
            var V2 = C2.subarray(0, j2), W2 = C2.subarray(j2);
            D2 = p2(V2), F2 = p2(W2), A3 = b2(V2, D2, 1), U3 = b2(W2, F2, 1);
          } else T2(1);
          if (E3 > M2) {
            s3 && T2(0);
            break;
          }
        }
        w2 && h3(z3 + 131072);
        for (var X2 = (1 << D2) - 1, Y2 = (1 << F2) - 1, Z2 = E3; ; Z2 = E3) {
          var $2 = (Q2 = A3[m2(a3, E3) & X2]) >> 4;
          if ((E3 += 15 & Q2) > M2) {
            s3 && T2(0);
            break;
          }
          if (Q2 || T2(2), $2 < 256) f3[z3++] = $2;
          else {
            if (256 == $2) {
              Z2 = E3, A3 = null;
              break;
            }
            var _2 = $2 - 254;
            if ($2 > 264) {
              var rr = n2[H2 = $2 - 257];
              _2 = k2(a3, E3, (1 << rr) - 1) + v2[H2], E3 += rr;
            }
            var ar = U3[m2(a3, E3) & Y2], er = ar >> 4;
            ar || T2(3), E3 += 15 & ar;
            W2 = u2[er];
            if (er > 3) {
              rr = i2[er];
              W2 += m2(a3, E3) & (1 << rr) - 1, E3 += rr;
            }
            if (E3 > M2) {
              s3 && T2(0);
              break;
            }
            w2 && h3(z3 + 131072);
            var nr = z3 + _2;
            if (z3 < W2) {
              var ir = c2 - W2, tr = Math.min(W2, nr);
              for (ir + z3 < 0 && T2(3); z3 < tr; ++z3) f3[z3] = o3[ir + z3];
            }
            for (; z3 < nr; ++z3) f3[z3] = f3[z3 - W2];
          }
        }
        e3.l = A3, e3.p = Z2, e3.b = z3, e3.f = x3, A3 && (x3 = 1, e3.m = D2, e3.d = U3, e3.n = F2);
      } while (!x3);
      return z3 != f3.length && d2 ? (function(a4, e4, n3) {
        return (null == n3 || n3 > a4.length) && (n3 = a4.length), new r2(a4.subarray(e4, n3));
      })(f3, 0, z3) : f3.subarray(0, z3);
    };
    z2 = new r2(0);
    U2 = "undefined" != typeof TextDecoder && new TextDecoder();
    try {
      U2.decode(z2, { stream: true });
    } catch (r3) {
    }
  }
});

// node_modules/construct-style-sheets-polyfill/dist/adoptedStyleSheets.js
var init_adoptedStyleSheets = __esm({
  "node_modules/construct-style-sheets-polyfill/dist/adoptedStyleSheets.js"() {
    (function() {
      "use strict";
      if (typeof document === "undefined" || "adoptedStyleSheets" in document) {
        return;
      }
      var hasShadyCss = "ShadyCSS" in window && !ShadyCSS.nativeShadow;
      var bootstrapper = document.implementation.createHTMLDocument("");
      var closedShadowRootRegistry = /* @__PURE__ */ new WeakMap();
      var _DOMException = typeof DOMException === "object" ? Error : DOMException;
      var defineProperty = Object.defineProperty;
      var forEach = Array.prototype.forEach;
      var importPattern = /@import.+?;?$/gm;
      function rejectImports(contents) {
        var _contents = contents.replace(importPattern, "");
        if (_contents !== contents) {
          console.warn("@import rules are not allowed here. See https://github.com/WICG/construct-stylesheets/issues/119#issuecomment-588352418");
        }
        return _contents.trim();
      }
      function isElementConnected(element) {
        return "isConnected" in element ? element.isConnected : document.contains(element);
      }
      function unique2(arr) {
        return arr.filter(function(value, index) {
          return arr.indexOf(value) === index;
        });
      }
      function diff(arr1, arr2) {
        return arr1.filter(function(value) {
          return arr2.indexOf(value) === -1;
        });
      }
      function removeNode(node) {
        node.parentNode.removeChild(node);
      }
      function getShadowRoot(element) {
        return element.shadowRoot || closedShadowRootRegistry.get(element);
      }
      var cssStyleSheetMethods = [
        "addRule",
        "deleteRule",
        "insertRule",
        "removeRule"
      ];
      var NonConstructedStyleSheet = CSSStyleSheet;
      var nonConstructedProto = NonConstructedStyleSheet.prototype;
      nonConstructedProto.replace = function() {
        return Promise.reject(new _DOMException("Can't call replace on non-constructed CSSStyleSheets."));
      };
      nonConstructedProto.replaceSync = function() {
        throw new _DOMException("Failed to execute 'replaceSync' on 'CSSStyleSheet': Can't call replaceSync on non-constructed CSSStyleSheets.");
      };
      function isCSSStyleSheetInstance(instance) {
        return typeof instance === "object" ? proto$1.isPrototypeOf(instance) || nonConstructedProto.isPrototypeOf(instance) : false;
      }
      function isNonConstructedStyleSheetInstance(instance) {
        return typeof instance === "object" ? nonConstructedProto.isPrototypeOf(instance) : false;
      }
      var $basicStyleElement = /* @__PURE__ */ new WeakMap();
      var $locations = /* @__PURE__ */ new WeakMap();
      var $adoptersByLocation = /* @__PURE__ */ new WeakMap();
      var $appliedMethods = /* @__PURE__ */ new WeakMap();
      function addAdopterLocation(sheet, location2) {
        var adopter = document.createElement("style");
        $adoptersByLocation.get(sheet).set(location2, adopter);
        $locations.get(sheet).push(location2);
        return adopter;
      }
      function getAdopterByLocation(sheet, location2) {
        return $adoptersByLocation.get(sheet).get(location2);
      }
      function removeAdopterLocation(sheet, location2) {
        $adoptersByLocation.get(sheet).delete(location2);
        $locations.set(sheet, $locations.get(sheet).filter(function(_location) {
          return _location !== location2;
        }));
      }
      function restyleAdopter(sheet, adopter) {
        requestAnimationFrame(function() {
          adopter.textContent = $basicStyleElement.get(sheet).textContent;
          $appliedMethods.get(sheet).forEach(function(command) {
            return adopter.sheet[command.method].apply(adopter.sheet, command.args);
          });
        });
      }
      function checkInvocationCorrectness(self) {
        if (!$basicStyleElement.has(self)) {
          throw new TypeError("Illegal invocation");
        }
      }
      function ConstructedStyleSheet() {
        var self = this;
        var style2 = document.createElement("style");
        bootstrapper.body.appendChild(style2);
        $basicStyleElement.set(self, style2);
        $locations.set(self, []);
        $adoptersByLocation.set(self, /* @__PURE__ */ new WeakMap());
        $appliedMethods.set(self, []);
      }
      var proto$1 = ConstructedStyleSheet.prototype;
      proto$1.replace = function replace(contents) {
        try {
          this.replaceSync(contents);
          return Promise.resolve(this);
        } catch (e3) {
          return Promise.reject(e3);
        }
      };
      proto$1.replaceSync = function replaceSync(contents) {
        checkInvocationCorrectness(this);
        if (typeof contents === "string") {
          var self_1 = this;
          $basicStyleElement.get(self_1).textContent = rejectImports(contents);
          $appliedMethods.set(self_1, []);
          $locations.get(self_1).forEach(function(location2) {
            if (location2.isConnected()) {
              restyleAdopter(self_1, getAdopterByLocation(self_1, location2));
            }
          });
        }
      };
      defineProperty(proto$1, "cssRules", {
        configurable: true,
        enumerable: true,
        get: function cssRules() {
          checkInvocationCorrectness(this);
          return $basicStyleElement.get(this).sheet.cssRules;
        }
      });
      defineProperty(proto$1, "media", {
        configurable: true,
        enumerable: true,
        get: function media() {
          checkInvocationCorrectness(this);
          return $basicStyleElement.get(this).sheet.media;
        }
      });
      cssStyleSheetMethods.forEach(function(method) {
        proto$1[method] = function() {
          var self = this;
          checkInvocationCorrectness(self);
          var args = arguments;
          $appliedMethods.get(self).push({ method, args });
          $locations.get(self).forEach(function(location2) {
            if (location2.isConnected()) {
              var sheet = getAdopterByLocation(self, location2).sheet;
              sheet[method].apply(sheet, args);
            }
          });
          var basicSheet = $basicStyleElement.get(self).sheet;
          return basicSheet[method].apply(basicSheet, args);
        };
      });
      defineProperty(ConstructedStyleSheet, Symbol.hasInstance, {
        configurable: true,
        value: isCSSStyleSheetInstance
      });
      var defaultObserverOptions = {
        childList: true,
        subtree: true
      };
      var locations = /* @__PURE__ */ new WeakMap();
      function getAssociatedLocation(element) {
        var location2 = locations.get(element);
        if (!location2) {
          location2 = new Location(element);
          locations.set(element, location2);
        }
        return location2;
      }
      function attachAdoptedStyleSheetProperty(constructor) {
        defineProperty(constructor.prototype, "adoptedStyleSheets", {
          configurable: true,
          enumerable: true,
          get: function() {
            return getAssociatedLocation(this).sheets;
          },
          set: function(sheets) {
            getAssociatedLocation(this).update(sheets);
          }
        });
      }
      function traverseWebComponents(node, callback) {
        var iter = document.createNodeIterator(
          node,
          NodeFilter.SHOW_ELEMENT,
          function(foundNode) {
            return getShadowRoot(foundNode) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          },
          null,
          false
        );
        for (var next = void 0; next = iter.nextNode(); ) {
          callback(getShadowRoot(next));
        }
      }
      var $element = /* @__PURE__ */ new WeakMap();
      var $uniqueSheets = /* @__PURE__ */ new WeakMap();
      var $observer = /* @__PURE__ */ new WeakMap();
      function isExistingAdopter(self, element) {
        return element instanceof HTMLStyleElement && $uniqueSheets.get(self).some(function(sheet) {
          return getAdopterByLocation(sheet, self);
        });
      }
      function getAdopterContainer(self) {
        var element = $element.get(self);
        return element instanceof Document ? element.body : element;
      }
      function adopt(self) {
        var styleList = document.createDocumentFragment();
        var sheets = $uniqueSheets.get(self);
        var observer = $observer.get(self);
        var container = getAdopterContainer(self);
        observer.disconnect();
        sheets.forEach(function(sheet) {
          styleList.appendChild(getAdopterByLocation(sheet, self) || addAdopterLocation(sheet, self));
        });
        container.insertBefore(styleList, null);
        observer.observe(container, defaultObserverOptions);
        sheets.forEach(function(sheet) {
          restyleAdopter(sheet, getAdopterByLocation(sheet, self));
        });
      }
      function Location(element) {
        var self = this;
        self.sheets = [];
        $element.set(self, element);
        $uniqueSheets.set(self, []);
        $observer.set(self, new MutationObserver(function(mutations, observer) {
          if (!document) {
            observer.disconnect();
            return;
          }
          mutations.forEach(function(mutation) {
            if (!hasShadyCss) {
              forEach.call(mutation.addedNodes, function(node) {
                if (!(node instanceof Element)) {
                  return;
                }
                traverseWebComponents(node, function(root) {
                  getAssociatedLocation(root).connect();
                });
              });
            }
            forEach.call(mutation.removedNodes, function(node) {
              if (!(node instanceof Element)) {
                return;
              }
              if (isExistingAdopter(self, node)) {
                adopt(self);
              }
              if (!hasShadyCss) {
                traverseWebComponents(node, function(root) {
                  getAssociatedLocation(root).disconnect();
                });
              }
            });
          });
        }));
      }
      Location.prototype = {
        isConnected: function() {
          var element = $element.get(this);
          return element instanceof Document ? element.readyState !== "loading" : isElementConnected(element.host);
        },
        connect: function() {
          var container = getAdopterContainer(this);
          $observer.get(this).observe(container, defaultObserverOptions);
          if ($uniqueSheets.get(this).length > 0) {
            adopt(this);
          }
          traverseWebComponents(container, function(root) {
            getAssociatedLocation(root).connect();
          });
        },
        disconnect: function() {
          $observer.get(this).disconnect();
        },
        update: function(sheets) {
          var self = this;
          var locationType = $element.get(self) === document ? "Document" : "ShadowRoot";
          if (!Array.isArray(sheets)) {
            throw new TypeError("Failed to set the 'adoptedStyleSheets' property on " + locationType + ": Iterator getter is not callable.");
          }
          if (!sheets.every(isCSSStyleSheetInstance)) {
            throw new TypeError("Failed to set the 'adoptedStyleSheets' property on " + locationType + ": Failed to convert value to 'CSSStyleSheet'");
          }
          if (sheets.some(isNonConstructedStyleSheetInstance)) {
            throw new TypeError("Failed to set the 'adoptedStyleSheets' property on " + locationType + ": Can't adopt non-constructed stylesheets");
          }
          self.sheets = sheets;
          var oldUniqueSheets = $uniqueSheets.get(self);
          var uniqueSheets = unique2(sheets);
          var removedSheets = diff(oldUniqueSheets, uniqueSheets);
          removedSheets.forEach(function(sheet) {
            removeNode(getAdopterByLocation(sheet, self));
            removeAdopterLocation(sheet, self);
          });
          $uniqueSheets.set(self, uniqueSheets);
          if (self.isConnected() && uniqueSheets.length > 0) {
            adopt(self);
          }
        }
      };
      window.CSSStyleSheet = ConstructedStyleSheet;
      attachAdoptedStyleSheetProperty(Document);
      if ("ShadowRoot" in window) {
        attachAdoptedStyleSheetProperty(ShadowRoot);
        var proto = Element.prototype;
        var attach_1 = proto.attachShadow;
        proto.attachShadow = function attachShadow(init) {
          var root = attach_1.call(this, init);
          if (init.mode === "closed") {
            closedShadowRootRegistry.set(this, root);
          }
          return root;
        };
      }
      var documentLocation = getAssociatedLocation(document);
      if (documentLocation.isConnected()) {
        documentLocation.connect();
      } else {
        document.addEventListener("DOMContentLoaded", documentLocation.connect.bind(documentLocation));
      }
    })();
  }
});

// node_modules/foliate-js/fixed-layout.js
var fixed_layout_exports = {};
__export(fixed_layout_exports, {
  FixedLayout: () => FixedLayout
});
var parseViewport, getViewport, _root, _observer, _spreads, _index, _portrait, _left, _right, _center, _side, _zoom, _FixedLayout_instances, createFrame_fn, render_fn, showSpread_fn, goLeft_fn, goRight_fn, reportLocation_fn, FixedLayout;
var init_fixed_layout = __esm({
  "node_modules/foliate-js/fixed-layout.js"() {
    init_adoptedStyleSheets();
    parseViewport = (str) => str?.split(/[,;\s]/)?.filter((x3) => x3)?.map((x3) => x3.split("=").map((x4) => x4.trim()));
    getViewport = (doc, viewport) => {
      if (doc.documentElement.localName === "svg") {
        const [, , width, height] = doc.documentElement.getAttribute("viewBox")?.split(/\s/) ?? [];
        return { width, height };
      }
      const meta = parseViewport(doc.querySelector('meta[name="viewport"]')?.getAttribute("content"));
      if (meta) return Object.fromEntries(meta);
      if (typeof viewport === "string") return parseViewport(viewport);
      if (viewport) return viewport;
      const img = doc.querySelector("img");
      if (img) return { width: img.naturalWidth, height: img.naturalHeight };
      console.warn(new Error("Missing viewport properties"));
      return { width: 1e3, height: 2e3 };
    };
    FixedLayout = class extends HTMLElement {
      constructor() {
        super();
        __privateAdd(this, _FixedLayout_instances);
        __privateAdd(this, _root, this.attachShadow({ mode: "closed" }));
        __privateAdd(this, _observer, new ResizeObserver(() => __privateMethod(this, _FixedLayout_instances, render_fn).call(this)));
        __privateAdd(this, _spreads);
        __privateAdd(this, _index, -1);
        __publicField(this, "defaultViewport");
        __publicField(this, "spread");
        __privateAdd(this, _portrait, false);
        __privateAdd(this, _left);
        __privateAdd(this, _right);
        __privateAdd(this, _center);
        __privateAdd(this, _side);
        __privateAdd(this, _zoom);
        const sheet = new CSSStyleSheet();
        __privateGet(this, _root).adoptedStyleSheets = [sheet];
        sheet.replaceSync(`:host {
            width: 100%;
            height: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
            overflow: auto;
        }`);
        __privateGet(this, _observer).observe(this);
      }
      attributeChangedCallback(name, _2, value) {
        switch (name) {
          case "zoom":
            __privateSet(this, _zoom, value !== "fit-width" && value !== "fit-page" ? parseFloat(value) : value);
            __privateMethod(this, _FixedLayout_instances, render_fn).call(this);
            break;
        }
      }
      open(book) {
        this.book = book;
        const { rendition } = book;
        this.spread = rendition?.spread;
        this.defaultViewport = rendition?.viewport;
        const rtl = book.dir === "rtl";
        const ltr = !rtl;
        this.rtl = rtl;
        if (rendition?.spread === "none")
          __privateSet(this, _spreads, book.sections.map((section) => ({ center: section })));
        else __privateSet(this, _spreads, book.sections.reduce((arr, section, i3) => {
          const last = arr[arr.length - 1];
          const { pageSpread } = section;
          const newSpread = () => {
            const spread = {};
            arr.push(spread);
            return spread;
          };
          if (pageSpread === "center") {
            const spread = last.left || last.right ? newSpread() : last;
            spread.center = section;
          } else if (pageSpread === "left") {
            const spread = last.center || last.left || ltr && i3 ? newSpread() : last;
            spread.left = section;
          } else if (pageSpread === "right") {
            const spread = last.center || last.right || rtl && i3 ? newSpread() : last;
            spread.right = section;
          } else if (ltr) {
            if (last.center || last.right) newSpread().left = section;
            else if (last.left || !i3) last.right = section;
            else last.left = section;
          } else {
            if (last.center || last.left) newSpread().right = section;
            else if (last.right || !i3) last.left = section;
            else last.right = section;
          }
          return arr;
        }, [{}]));
      }
      get index() {
        const spread = __privateGet(this, _spreads)[__privateGet(this, _index)];
        const section = spread?.center ?? (this.side === "left" ? spread.left ?? spread.right : spread.right ?? spread.left);
        return this.book.sections.indexOf(section);
      }
      getSpreadOf(section) {
        const spreads = __privateGet(this, _spreads);
        for (let index = 0; index < spreads.length; index++) {
          const { left, right, center } = spreads[index];
          if (left === section) return { index, side: "left" };
          if (right === section) return { index, side: "right" };
          if (center === section) return { index, side: "center" };
        }
      }
      async goToSpread(index, side, reason) {
        if (index < 0 || index > __privateGet(this, _spreads).length - 1) return;
        if (index === __privateGet(this, _index)) {
          __privateMethod(this, _FixedLayout_instances, render_fn).call(this, side);
          return;
        }
        __privateSet(this, _index, index);
        const spread = __privateGet(this, _spreads)[index];
        if (spread.center) {
          const index2 = this.book.sections.indexOf(spread.center);
          const src = await spread.center?.load?.();
          await __privateMethod(this, _FixedLayout_instances, showSpread_fn).call(this, { center: { index: index2, src } });
        } else {
          const indexL = this.book.sections.indexOf(spread.left);
          const indexR = this.book.sections.indexOf(spread.right);
          const srcL = await spread.left?.load?.();
          const srcR = await spread.right?.load?.();
          const left = { index: indexL, src: srcL };
          const right = { index: indexR, src: srcR };
          await __privateMethod(this, _FixedLayout_instances, showSpread_fn).call(this, { left, right, side });
        }
        __privateMethod(this, _FixedLayout_instances, reportLocation_fn).call(this, reason);
      }
      async select(target) {
        await this.goTo(target);
      }
      async goTo(target) {
        const { book } = this;
        const resolved = await target;
        const section = book.sections[resolved.index];
        if (!section) return;
        const { index, side } = this.getSpreadOf(section);
        await this.goToSpread(index, side);
      }
      async next() {
        const s3 = this.rtl ? __privateMethod(this, _FixedLayout_instances, goLeft_fn).call(this) : __privateMethod(this, _FixedLayout_instances, goRight_fn).call(this);
        if (s3) __privateMethod(this, _FixedLayout_instances, reportLocation_fn).call(this, "page");
        else return this.goToSpread(__privateGet(this, _index) + 1, this.rtl ? "right" : "left", "page");
      }
      async prev() {
        const s3 = this.rtl ? __privateMethod(this, _FixedLayout_instances, goRight_fn).call(this) : __privateMethod(this, _FixedLayout_instances, goLeft_fn).call(this);
        if (s3) __privateMethod(this, _FixedLayout_instances, reportLocation_fn).call(this, "page");
        else return this.goToSpread(__privateGet(this, _index) - 1, this.rtl ? "left" : "right", "page");
      }
      getContents() {
        return Array.from(__privateGet(this, _root).querySelectorAll("iframe"), (frame) => ({
          doc: frame.contentDocument
          // TODO: index, overlayer
        }));
      }
      destroy() {
        __privateGet(this, _observer).unobserve(this);
      }
    };
    _root = new WeakMap();
    _observer = new WeakMap();
    _spreads = new WeakMap();
    _index = new WeakMap();
    _portrait = new WeakMap();
    _left = new WeakMap();
    _right = new WeakMap();
    _center = new WeakMap();
    _side = new WeakMap();
    _zoom = new WeakMap();
    _FixedLayout_instances = new WeakSet();
    createFrame_fn = async function({ index, src: srcOption }) {
      const srcOptionIsString = typeof srcOption === "string";
      const src = srcOptionIsString ? srcOption : srcOption?.src;
      const onZoom = srcOptionIsString ? null : srcOption?.onZoom;
      const element = document.createElement("div");
      const iframe = document.createElement("iframe");
      element.append(iframe);
      Object.assign(iframe.style, {
        border: "0",
        display: "none",
        overflow: "hidden"
      });
      iframe.setAttribute("sandbox", "allow-same-origin allow-scripts");
      iframe.setAttribute("scrolling", "no");
      iframe.setAttribute("part", "filter");
      __privateGet(this, _root).append(element);
      if (!src) return { blank: true, element, iframe };
      return new Promise((resolve) => {
        iframe.addEventListener("load", () => {
          const doc = iframe.contentDocument;
          this.dispatchEvent(new CustomEvent("load", { detail: { doc, index } }));
          const { width, height } = getViewport(doc, this.defaultViewport);
          resolve({
            element,
            iframe,
            width: parseFloat(width),
            height: parseFloat(height),
            onZoom
          });
        }, { once: true });
        iframe.src = src;
      });
    };
    render_fn = function(side = __privateGet(this, _side)) {
      if (!side) return;
      const left = __privateGet(this, _left) ?? {};
      const right = __privateGet(this, _center) ?? __privateGet(this, _right);
      const target = side === "left" ? left : right;
      const { width, height } = this.getBoundingClientRect();
      const portrait = this.spread !== "both" && this.spread !== "portrait" && height > width;
      __privateSet(this, _portrait, portrait);
      const blankWidth = left.width ?? right.width;
      const blankHeight = left.height ?? right.height;
      const scale = typeof __privateGet(this, _zoom) === "number" && !isNaN(__privateGet(this, _zoom)) ? __privateGet(this, _zoom) : __privateGet(this, _zoom) === "fit-width" ? portrait || __privateGet(this, _center) ? width / (target.width ?? blankWidth) : width / ((left.width ?? blankWidth) + (right.width ?? blankWidth)) : portrait || __privateGet(this, _center) ? Math.min(
        width / (target.width ?? blankWidth),
        height / (target.height ?? blankHeight)
      ) : Math.min(
        width / ((left.width ?? blankWidth) + (right.width ?? blankWidth)),
        height / Math.max(
          left.height ?? blankHeight,
          right.height ?? blankHeight
        )
      );
      const transform = (frame) => {
        let { element, iframe, width: width2, height: height2, blank, onZoom } = frame;
        if (onZoom) onZoom({ doc: frame.iframe.contentDocument, scale });
        const iframeScale = onZoom ? scale : 1;
        Object.assign(iframe.style, {
          width: `${width2 * iframeScale}px`,
          height: `${height2 * iframeScale}px`,
          transform: onZoom ? "none" : `scale(${scale})`,
          transformOrigin: "top left",
          display: blank ? "none" : "block"
        });
        Object.assign(element.style, {
          width: `${(width2 ?? blankWidth) * scale}px`,
          height: `${(height2 ?? blankHeight) * scale}px`,
          overflow: "hidden",
          display: "block",
          flexShrink: "0",
          marginBlock: "auto"
        });
        if (portrait && frame !== target) {
          element.style.display = "none";
        }
      };
      if (__privateGet(this, _center)) {
        transform(__privateGet(this, _center));
      } else {
        transform(left);
        transform(right);
      }
    };
    showSpread_fn = async function({ left, right, center, side }) {
      __privateGet(this, _root).replaceChildren();
      __privateSet(this, _left, null);
      __privateSet(this, _right, null);
      __privateSet(this, _center, null);
      if (center) {
        __privateSet(this, _center, await __privateMethod(this, _FixedLayout_instances, createFrame_fn).call(this, center));
        __privateSet(this, _side, "center");
        __privateMethod(this, _FixedLayout_instances, render_fn).call(this);
      } else {
        __privateSet(this, _left, await __privateMethod(this, _FixedLayout_instances, createFrame_fn).call(this, left));
        __privateSet(this, _right, await __privateMethod(this, _FixedLayout_instances, createFrame_fn).call(this, right));
        __privateSet(this, _side, __privateGet(this, _left).blank ? "right" : __privateGet(this, _right).blank ? "left" : side);
        __privateMethod(this, _FixedLayout_instances, render_fn).call(this);
      }
    };
    goLeft_fn = function() {
      if (__privateGet(this, _center) || __privateGet(this, _left)?.blank) return;
      if (__privateGet(this, _portrait) && __privateGet(this, _left)?.element?.style?.display === "none") {
        __privateGet(this, _right).element.style.display = "none";
        __privateGet(this, _left).element.style.display = "block";
        __privateSet(this, _side, "left");
        return true;
      }
    };
    goRight_fn = function() {
      if (__privateGet(this, _center) || __privateGet(this, _right)?.blank) return;
      if (__privateGet(this, _portrait) && __privateGet(this, _right)?.element?.style?.display === "none") {
        __privateGet(this, _left).element.style.display = "none";
        __privateGet(this, _right).element.style.display = "block";
        __privateSet(this, _side, "right");
        return true;
      }
    };
    reportLocation_fn = function(reason) {
      this.dispatchEvent(new CustomEvent("relocate", { detail: { reason, range: null, index: this.index, fraction: 0, size: 1 } }));
    };
    __publicField(FixedLayout, "observedAttributes", ["zoom"]);
    customElements.define("foliate-fxl", FixedLayout);
  }
});

// node_modules/foliate-js/paginator.js
var paginator_exports = {};
__export(paginator_exports, {
  Paginator: () => Paginator
});
var wait, debounce, lerp, easeOutQuad, animate, uncollapse, makeRange, bisectNode, SHOW_ELEMENT, SHOW_TEXT, SHOW_CDATA_SECTION, FILTER_ACCEPT, FILTER_REJECT, FILTER_SKIP, filter2, getBoundingClientRect, getVisibleRange, selectionIsBackward, setSelectionTo, getDirection, getBackground, makeMarginals, setStylesImportant, _observer2, _element, _iframe, _contentRange, _overlayer, _vertical, _rtl, _column, _size, _layout, View, _root2, _observer3, _top, _background, _container, _header, _footer, _view, _vertical2, _rtl2, _margin, _index2, _anchor, _justAnchored, _locked, _styles, _styleMap, _mediaQuery, _mediaQueryListener, _scrollBounds, _touchState, _touchScrolled, _lastVisibleRange, _Paginator_instances, createView_fn, replaceBackground_fn, beforeRender_fn, onTouchStart_fn, onTouchMove_fn, onTouchEnd_fn, getRectMapper_fn, scrollToRect_fn, scrollTo_fn, scrollToPage_fn, scrollToAnchor_fn, getVisibleRange_fn, afterScroll_fn, display_fn, canGoToIndex_fn, goTo_fn, scrollPrev_fn, scrollNext_fn, adjacentIndex_fn, turnPage_fn, Paginator;
var init_paginator = __esm({
  "node_modules/foliate-js/paginator.js"() {
    wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    debounce = (f3, wait2, immediate) => {
      let timeout;
      return (...args) => {
        const later = () => {
          timeout = null;
          if (!immediate) f3(...args);
        };
        const callNow = immediate && !timeout;
        if (timeout) clearTimeout(timeout);
        timeout = setTimeout(later, wait2);
        if (callNow) f3(...args);
      };
    };
    lerp = (min, max, x3) => x3 * (max - min) + min;
    easeOutQuad = (x3) => 1 - (1 - x3) * (1 - x3);
    animate = (a3, b3, duration, ease, render) => new Promise((resolve) => {
      let start;
      const step = (now) => {
        start ?? (start = now);
        const fraction = Math.min(1, (now - start) / duration);
        render(lerp(a3, b3, ease(fraction)));
        if (fraction < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    uncollapse = (range) => {
      if (!range?.collapsed) return range;
      const { endOffset, endContainer } = range;
      if (endContainer.nodeType === 1) {
        const node = endContainer.childNodes[endOffset];
        if (node?.nodeType === 1) return node;
        return endContainer;
      }
      if (endOffset + 1 < endContainer.length) range.setEnd(endContainer, endOffset + 1);
      else if (endOffset > 1) range.setStart(endContainer, endOffset - 1);
      else return endContainer.parentNode;
      return range;
    };
    makeRange = (doc, node, start, end = start) => {
      const range = doc.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      return range;
    };
    bisectNode = (doc, node, cb, start = 0, end = node.nodeValue.length) => {
      if (end - start === 1) {
        const result2 = cb(makeRange(doc, node, start), makeRange(doc, node, end));
        return result2 < 0 ? start : end;
      }
      const mid = Math.floor(start + (end - start) / 2);
      const result = cb(makeRange(doc, node, start, mid), makeRange(doc, node, mid, end));
      return result < 0 ? bisectNode(doc, node, cb, start, mid) : result > 0 ? bisectNode(doc, node, cb, mid, end) : mid;
    };
    ({
      SHOW_ELEMENT,
      SHOW_TEXT,
      SHOW_CDATA_SECTION,
      FILTER_ACCEPT,
      FILTER_REJECT,
      FILTER_SKIP
    } = NodeFilter);
    filter2 = SHOW_ELEMENT | SHOW_TEXT | SHOW_CDATA_SECTION;
    getBoundingClientRect = (target) => {
      let top = Infinity, right = -Infinity, left = Infinity, bottom = -Infinity;
      for (const rect of target.getClientRects()) {
        left = Math.min(left, rect.left);
        top = Math.min(top, rect.top);
        right = Math.max(right, rect.right);
        bottom = Math.max(bottom, rect.bottom);
      }
      return new DOMRect(left, top, right - left, bottom - top);
    };
    getVisibleRange = (doc, start, end, mapRect) => {
      const acceptNode2 = (node) => {
        const name = node.localName?.toLowerCase();
        if (name === "script" || name === "style") return FILTER_REJECT;
        if (node.nodeType === 1) {
          const { left, right } = mapRect(node.getBoundingClientRect());
          if (right < start || left > end) return FILTER_REJECT;
          if (left >= start && right <= end) return FILTER_ACCEPT;
        } else {
          if (!node.nodeValue?.trim()) return FILTER_SKIP;
          const range2 = doc.createRange();
          range2.selectNodeContents(node);
          const { left, right } = mapRect(range2.getBoundingClientRect());
          if (right >= start && left <= end) return FILTER_ACCEPT;
        }
        return FILTER_SKIP;
      };
      const walker = doc.createTreeWalker(doc.body, filter2, { acceptNode: acceptNode2 });
      const nodes = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode())
        nodes.push(node);
      const from = nodes[0] ?? doc.body;
      const to = nodes[nodes.length - 1] ?? from;
      const startOffset = from.nodeType === 1 ? 0 : bisectNode(doc, from, (a3, b3) => {
        const p3 = mapRect(getBoundingClientRect(a3));
        const q2 = mapRect(getBoundingClientRect(b3));
        if (p3.right < start && q2.left > start) return 0;
        return q2.left > start ? -1 : 1;
      });
      const endOffset = to.nodeType === 1 ? 0 : bisectNode(doc, to, (a3, b3) => {
        const p3 = mapRect(getBoundingClientRect(a3));
        const q2 = mapRect(getBoundingClientRect(b3));
        if (p3.right < end && q2.left > end) return 0;
        return q2.left > end ? -1 : 1;
      });
      const range = doc.createRange();
      range.setStart(from, startOffset);
      range.setEnd(to, endOffset);
      return range;
    };
    selectionIsBackward = (sel) => {
      const range = document.createRange();
      range.setStart(sel.anchorNode, sel.anchorOffset);
      range.setEnd(sel.focusNode, sel.focusOffset);
      return range.collapsed;
    };
    setSelectionTo = (target, collapse2) => {
      let range;
      if (target.startContainer) range = target.cloneRange();
      else if (target.nodeType) {
        range = document.createRange();
        range.selectNode(target);
      }
      if (range) {
        const sel = range.startContainer.ownerDocument.defaultView.getSelection();
        sel.removeAllRanges();
        if (collapse2 === -1) range.collapse(true);
        else if (collapse2 === 1) range.collapse();
        sel.addRange(range);
      }
    };
    getDirection = (doc) => {
      const { defaultView } = doc;
      const { writingMode, direction } = defaultView.getComputedStyle(doc.body);
      const vertical = writingMode === "vertical-rl" || writingMode === "vertical-lr";
      const rtl = doc.body.dir === "rtl" || direction === "rtl" || doc.documentElement.dir === "rtl";
      return { vertical, rtl };
    };
    getBackground = (doc) => {
      const bodyStyle = doc.defaultView.getComputedStyle(doc.body);
      return bodyStyle.backgroundColor === "rgba(0, 0, 0, 0)" && bodyStyle.backgroundImage === "none" ? doc.defaultView.getComputedStyle(doc.documentElement).background : bodyStyle.background;
    };
    makeMarginals = (length, part) => Array.from({ length }, () => {
      const div = document.createElement("div");
      const child = document.createElement("div");
      div.append(child);
      child.setAttribute("part", part);
      return div;
    });
    setStylesImportant = (el, styles) => {
      const { style: style2 } = el;
      for (const [k3, v3] of Object.entries(styles)) style2.setProperty(k3, v3, "important");
    };
    View = class {
      constructor({ container, onExpand }) {
        __privateAdd(this, _observer2, new ResizeObserver(() => this.expand()));
        __privateAdd(this, _element, document.createElement("div"));
        __privateAdd(this, _iframe, document.createElement("iframe"));
        __privateAdd(this, _contentRange, document.createRange());
        __privateAdd(this, _overlayer);
        __privateAdd(this, _vertical, false);
        __privateAdd(this, _rtl, false);
        __privateAdd(this, _column, true);
        __privateAdd(this, _size);
        __privateAdd(this, _layout, {});
        this.container = container;
        this.onExpand = onExpand;
        __privateGet(this, _iframe).setAttribute("part", "filter");
        __privateGet(this, _element).append(__privateGet(this, _iframe));
        Object.assign(__privateGet(this, _element).style, {
          boxSizing: "content-box",
          position: "relative",
          overflow: "hidden",
          flex: "0 0 auto",
          width: "100%",
          height: "100%",
          display: "flex",
          justifyContent: "center",
          alignItems: "center"
        });
        Object.assign(__privateGet(this, _iframe).style, {
          overflow: "hidden",
          border: "0",
          display: "none",
          width: "100%",
          height: "100%"
        });
        __privateGet(this, _iframe).setAttribute("sandbox", "allow-same-origin allow-scripts");
        __privateGet(this, _iframe).setAttribute("scrolling", "no");
      }
      get element() {
        return __privateGet(this, _element);
      }
      get document() {
        return __privateGet(this, _iframe).contentDocument;
      }
      async load(src, afterLoad, beforeRender) {
        if (typeof src !== "string") throw new Error(`${src} is not string`);
        return new Promise((resolve) => {
          __privateGet(this, _iframe).addEventListener("load", () => {
            const doc = this.document;
            afterLoad?.(doc);
            __privateGet(this, _iframe).style.display = "block";
            const { vertical, rtl } = getDirection(doc);
            this.docBackground = getBackground(doc);
            doc.body.style.background = "none";
            const background = this.docBackground;
            __privateGet(this, _iframe).style.display = "none";
            __privateSet(this, _vertical, vertical);
            __privateSet(this, _rtl, rtl);
            __privateGet(this, _contentRange).selectNodeContents(doc.body);
            const layout = beforeRender?.({ vertical, rtl, background });
            __privateGet(this, _iframe).style.display = "block";
            this.render(layout);
            __privateGet(this, _observer2).observe(doc.body);
            doc.fonts.ready.then(() => this.expand());
            resolve();
          }, { once: true });
          __privateGet(this, _iframe).src = src;
        });
      }
      render(layout) {
        if (!layout || !this.document) return;
        __privateSet(this, _column, layout.flow !== "scrolled");
        __privateSet(this, _layout, layout);
        if (__privateGet(this, _column)) this.columnize(layout);
        else this.scrolled(layout);
      }
      scrolled({ margin, gap, columnWidth }) {
        const vertical = __privateGet(this, _vertical);
        const doc = this.document;
        setStylesImportant(doc.documentElement, {
          "box-sizing": "border-box",
          "padding": vertical ? `${margin * 1.5}px ${gap}px` : `0 ${gap}px`,
          "column-width": "auto",
          "height": "auto",
          "width": "auto"
        });
        setStylesImportant(doc.body, {
          [vertical ? "max-height" : "max-width"]: `${columnWidth}px`,
          "margin": "auto"
        });
        this.setImageSize();
        this.expand();
      }
      columnize({ width, height, margin, gap, columnWidth }) {
        const vertical = __privateGet(this, _vertical);
        __privateSet(this, _size, vertical ? height : width);
        const doc = this.document;
        setStylesImportant(doc.documentElement, {
          "box-sizing": "border-box",
          "column-width": `${Math.trunc(columnWidth)}px`,
          "column-gap": vertical ? `${margin}px` : `${gap}px`,
          "column-fill": "auto",
          ...vertical ? { "width": `${width}px` } : { "height": `${height}px` },
          "padding": vertical ? `${margin / 2}px ${gap}px` : `0 ${gap / 2}px`,
          "overflow": "hidden",
          // force wrap long words
          "overflow-wrap": "break-word",
          // reset some potentially problematic props
          "position": "static",
          "border": "0",
          "margin": "0",
          "max-height": "none",
          "max-width": "none",
          "min-height": "none",
          "min-width": "none",
          // fix glyph clipping in WebKit
          "-webkit-line-box-contain": "block glyphs replaced"
        });
        setStylesImportant(doc.body, {
          "max-height": "none",
          "max-width": "none",
          "margin": "0"
        });
        this.setImageSize();
        this.expand();
      }
      setImageSize() {
        const { width, height, margin } = __privateGet(this, _layout);
        const vertical = __privateGet(this, _vertical);
        const doc = this.document;
        for (const el of doc.body.querySelectorAll("img, svg, video")) {
          const { maxHeight, maxWidth } = doc.defaultView.getComputedStyle(el);
          setStylesImportant(el, {
            "max-height": vertical ? maxHeight !== "none" && maxHeight !== "0px" ? maxHeight : "100%" : `${height - margin * 2}px`,
            "max-width": vertical ? `${width - margin * 2}px` : maxWidth !== "none" && maxWidth !== "0px" ? maxWidth : "100%",
            "object-fit": "contain",
            "page-break-inside": "avoid",
            "break-inside": "avoid",
            "box-sizing": "border-box"
          });
        }
      }
      expand() {
        const { documentElement } = this.document;
        if (__privateGet(this, _column)) {
          const side = __privateGet(this, _vertical) ? "height" : "width";
          const otherSide = __privateGet(this, _vertical) ? "width" : "height";
          const contentRect = __privateGet(this, _contentRange).getBoundingClientRect();
          const rootRect = documentElement.getBoundingClientRect();
          const contentStart = __privateGet(this, _vertical) ? 0 : __privateGet(this, _rtl) ? rootRect.right - contentRect.right : contentRect.left - rootRect.left;
          const contentSize = contentStart + contentRect[side];
          const pageCount = Math.ceil(contentSize / __privateGet(this, _size));
          const expandedSize = pageCount * __privateGet(this, _size);
          __privateGet(this, _element).style.padding = "0";
          __privateGet(this, _iframe).style[side] = `${expandedSize}px`;
          __privateGet(this, _element).style[side] = `${expandedSize + __privateGet(this, _size) * 2}px`;
          __privateGet(this, _iframe).style[otherSide] = "100%";
          __privateGet(this, _element).style[otherSide] = "100%";
          documentElement.style[side] = `${__privateGet(this, _size)}px`;
          if (__privateGet(this, _overlayer)) {
            __privateGet(this, _overlayer).element.style.margin = "0";
            __privateGet(this, _overlayer).element.style.left = __privateGet(this, _vertical) ? "0" : `${__privateGet(this, _size)}px`;
            __privateGet(this, _overlayer).element.style.top = __privateGet(this, _vertical) ? `${__privateGet(this, _size)}px` : "0";
            __privateGet(this, _overlayer).element.style[side] = `${expandedSize}px`;
            __privateGet(this, _overlayer).redraw();
          }
        } else {
          const side = __privateGet(this, _vertical) ? "width" : "height";
          const otherSide = __privateGet(this, _vertical) ? "height" : "width";
          const contentSize = documentElement.getBoundingClientRect()[side];
          const expandedSize = contentSize;
          const { margin, gap } = __privateGet(this, _layout);
          const padding = __privateGet(this, _vertical) ? `0 ${gap}px` : `${margin}px 0`;
          __privateGet(this, _element).style.padding = padding;
          __privateGet(this, _iframe).style[side] = `${expandedSize}px`;
          __privateGet(this, _element).style[side] = `${expandedSize}px`;
          __privateGet(this, _iframe).style[otherSide] = "100%";
          __privateGet(this, _element).style[otherSide] = "100%";
          if (__privateGet(this, _overlayer)) {
            __privateGet(this, _overlayer).element.style.margin = padding;
            __privateGet(this, _overlayer).element.style.left = "0";
            __privateGet(this, _overlayer).element.style.top = "0";
            __privateGet(this, _overlayer).element.style[side] = `${expandedSize}px`;
            __privateGet(this, _overlayer).redraw();
          }
        }
        this.onExpand();
      }
      set overlayer(overlayer) {
        __privateSet(this, _overlayer, overlayer);
        __privateGet(this, _element).append(overlayer.element);
      }
      get overlayer() {
        return __privateGet(this, _overlayer);
      }
      destroy() {
        if (this.document) __privateGet(this, _observer2).unobserve(this.document.body);
      }
    };
    _observer2 = new WeakMap();
    _element = new WeakMap();
    _iframe = new WeakMap();
    _contentRange = new WeakMap();
    _overlayer = new WeakMap();
    _vertical = new WeakMap();
    _rtl = new WeakMap();
    _column = new WeakMap();
    _size = new WeakMap();
    _layout = new WeakMap();
    Paginator = class extends HTMLElement {
      constructor() {
        super();
        __privateAdd(this, _Paginator_instances);
        __privateAdd(this, _root2, this.attachShadow({ mode: "closed" }));
        __privateAdd(this, _observer3, new ResizeObserver(() => this.render()));
        __privateAdd(this, _top);
        __privateAdd(this, _background);
        __privateAdd(this, _container);
        __privateAdd(this, _header);
        __privateAdd(this, _footer);
        __privateAdd(this, _view);
        __privateAdd(this, _vertical2, false);
        __privateAdd(this, _rtl2, false);
        __privateAdd(this, _margin, 0);
        __privateAdd(this, _index2, -1);
        __privateAdd(this, _anchor, 0);
        // anchor view to a fraction (0-1), Range, or Element
        __privateAdd(this, _justAnchored, false);
        __privateAdd(this, _locked, false);
        // while true, prevent any further navigation
        __privateAdd(this, _styles);
        __privateAdd(this, _styleMap, /* @__PURE__ */ new WeakMap());
        __privateAdd(this, _mediaQuery, matchMedia("(prefers-color-scheme: dark)"));
        __privateAdd(this, _mediaQueryListener);
        __privateAdd(this, _scrollBounds);
        __privateAdd(this, _touchState);
        __privateAdd(this, _touchScrolled);
        __privateAdd(this, _lastVisibleRange);
        __privateGet(this, _root2).innerHTML = `<style>
        :host {
            display: block;
            container-type: size;
        }
        :host, #top {
            box-sizing: border-box;
            position: relative;
            overflow: hidden;
            width: 100%;
            height: 100%;
        }
        #top {
            --_gap: 7%;
            --_margin: 48px;
            --_max-inline-size: 720px;
            --_max-block-size: 1440px;
            --_max-column-count: 2;
            --_max-column-count-portrait: 1;
            --_max-column-count-spread: var(--_max-column-count);
            --_half-gap: calc(var(--_gap) / 2);
            --_max-width: calc(var(--_max-inline-size) * var(--_max-column-count-spread));
            --_max-height: var(--_max-block-size);
            display: grid;
            grid-template-columns:
                minmax(var(--_half-gap), 1fr)
                var(--_half-gap)
                minmax(0, calc(var(--_max-width) - var(--_gap)))
                var(--_half-gap)
                minmax(var(--_half-gap), 1fr);
            grid-template-rows:
                minmax(var(--_margin), 1fr)
                minmax(0, var(--_max-height))
                minmax(var(--_margin), 1fr);
            &.vertical {
                --_max-column-count-spread: var(--_max-column-count-portrait);
                --_max-width: var(--_max-block-size);
                --_max-height: calc(var(--_max-inline-size) * var(--_max-column-count-spread));
            }
            @container (orientation: portrait) {
                & {
                    --_max-column-count-spread: var(--_max-column-count-portrait);
                }
                &.vertical {
                    --_max-column-count-spread: var(--_max-column-count);
                }
            }
        }
        #background {
            grid-column: 1 / -1;
            grid-row: 1 / -1;
        }
        #container {
            grid-column: 2 / 5;
            grid-row: 2;
            overflow: hidden;
        }
        :host([flow="scrolled"]) #container {
            grid-column: 1 / -1;
            grid-row: 1 / -1;
            overflow: auto;
        }
        #header {
            grid-column: 3 / 4;
            grid-row: 1;
        }
        #footer {
            grid-column: 3 / 4;
            grid-row: 3;
            align-self: end;
        }
        #header, #footer {
            display: grid;
            height: var(--_margin);
        }
        :is(#header, #footer) > * {
            display: flex;
            align-items: center;
            min-width: 0;
        }
        :is(#header, #footer) > * > * {
            width: 100%;
            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
            text-align: center;
            font-size: .75em;
            opacity: .6;
        }
        </style>
        <div id="top">
            <div id="background" part="filter"></div>
            <div id="header"></div>
            <div id="container" part="container"></div>
            <div id="footer"></div>
        </div>
        `;
        __privateSet(this, _top, __privateGet(this, _root2).getElementById("top"));
        __privateSet(this, _background, __privateGet(this, _root2).getElementById("background"));
        __privateSet(this, _container, __privateGet(this, _root2).getElementById("container"));
        __privateSet(this, _header, __privateGet(this, _root2).getElementById("header"));
        __privateSet(this, _footer, __privateGet(this, _root2).getElementById("footer"));
        __privateGet(this, _observer3).observe(__privateGet(this, _container));
        __privateGet(this, _container).addEventListener("scroll", () => this.dispatchEvent(new Event("scroll")));
        __privateGet(this, _container).addEventListener("scroll", debounce(() => {
          if (this.scrolled) {
            if (__privateGet(this, _justAnchored)) __privateSet(this, _justAnchored, false);
            else __privateMethod(this, _Paginator_instances, afterScroll_fn).call(this, "scroll");
          }
        }, 250));
        const opts = { passive: false };
        this.addEventListener("touchstart", __privateMethod(this, _Paginator_instances, onTouchStart_fn).bind(this), opts);
        this.addEventListener("touchmove", __privateMethod(this, _Paginator_instances, onTouchMove_fn).bind(this), opts);
        this.addEventListener("touchend", __privateMethod(this, _Paginator_instances, onTouchEnd_fn).bind(this));
        this.addEventListener("load", ({ detail: { doc } }) => {
          doc.addEventListener("touchstart", __privateMethod(this, _Paginator_instances, onTouchStart_fn).bind(this), opts);
          doc.addEventListener("touchmove", __privateMethod(this, _Paginator_instances, onTouchMove_fn).bind(this), opts);
          doc.addEventListener("touchend", __privateMethod(this, _Paginator_instances, onTouchEnd_fn).bind(this));
        });
        this.addEventListener("relocate", ({ detail }) => {
          if (detail.reason === "selection") setSelectionTo(__privateGet(this, _anchor), 0);
          else if (detail.reason === "navigation") {
            if (__privateGet(this, _anchor) === 1) setSelectionTo(detail.range, 1);
            else if (typeof __privateGet(this, _anchor) === "number")
              setSelectionTo(detail.range, -1);
            else setSelectionTo(__privateGet(this, _anchor), -1);
          }
        });
        const checkPointerSelection = debounce((range, sel) => {
          if (!sel.rangeCount) return;
          const selRange = sel.getRangeAt(0);
          const backward = selectionIsBackward(sel);
          if (backward && selRange.compareBoundaryPoints(Range.START_TO_START, range) < 0)
            this.prev();
          else if (!backward && selRange.compareBoundaryPoints(Range.END_TO_END, range) > 0)
            this.next();
        }, 700);
        this.addEventListener("load", ({ detail: { doc } }) => {
          let isPointerSelecting = false;
          doc.addEventListener("pointerdown", () => isPointerSelecting = true);
          doc.addEventListener("pointerup", () => isPointerSelecting = false);
          let isKeyboardSelecting = false;
          doc.addEventListener("keydown", () => isKeyboardSelecting = true);
          doc.addEventListener("keyup", () => isKeyboardSelecting = false);
          doc.addEventListener("selectionchange", () => {
            if (this.scrolled) return;
            const range = __privateGet(this, _lastVisibleRange);
            if (!range) return;
            const sel = doc.getSelection();
            if (!sel.rangeCount) return;
            if (isPointerSelecting && sel.type === "Range")
              checkPointerSelection(range, sel);
            else if (isKeyboardSelecting) {
              const selRange = sel.getRangeAt(0).cloneRange();
              const backward = selectionIsBackward(sel);
              if (!backward) selRange.collapse();
              __privateMethod(this, _Paginator_instances, scrollToAnchor_fn).call(this, selRange);
            }
          });
          doc.addEventListener("focusin", (e3) => this.scrolled ? null : (
            // NOTE: `requestAnimationFrame` is needed in WebKit
            requestAnimationFrame(() => __privateMethod(this, _Paginator_instances, scrollToAnchor_fn).call(this, e3.target))
          ));
        });
        __privateSet(this, _mediaQueryListener, () => {
          if (!__privateGet(this, _view)) return;
          __privateMethod(this, _Paginator_instances, replaceBackground_fn).call(this, __privateGet(this, _view).docBackground, this.columnCount);
        });
        __privateGet(this, _mediaQuery).addEventListener("change", __privateGet(this, _mediaQueryListener));
      }
      attributeChangedCallback(name, _2, value) {
        switch (name) {
          case "flow":
            this.render();
            break;
          case "gap":
          case "margin":
          case "max-block-size":
          case "max-column-count":
            __privateGet(this, _top).style.setProperty("--_" + name, value);
            this.render();
            break;
          case "max-inline-size":
            __privateGet(this, _top).style.setProperty("--_" + name, value);
            this.render();
            break;
        }
      }
      open(book) {
        this.bookDir = book.dir;
        this.sections = book.sections;
        book.transformTarget?.addEventListener("data", ({ detail }) => {
          if (detail.type !== "text/css") return;
          const w2 = innerWidth;
          const h3 = innerHeight;
          detail.data = Promise.resolve(detail.data).then((data) => data.replace(/(?<=[{\s;])-epub-/gi, "").replace(/(\d*\.?\d+)vw/gi, (_2, d2) => parseFloat(d2) * w2 / 100 + "px").replace(/(\d*\.?\d+)vh/gi, (_2, d2) => parseFloat(d2) * h3 / 100 + "px").replace(/page-break-(after|before|inside)\s*:/gi, (_2, x3) => `-webkit-column-break-${x3}:`).replace(/break-(after|before|inside)\s*:\s*(avoid-)?page/gi, (_2, x3, y3) => `break-${x3}: ${y3 ?? ""}column`));
        });
      }
      render() {
        if (!__privateGet(this, _view)) return;
        __privateGet(this, _view).render(__privateMethod(this, _Paginator_instances, beforeRender_fn).call(this, {
          vertical: __privateGet(this, _vertical2),
          rtl: __privateGet(this, _rtl2)
        }));
        __privateMethod(this, _Paginator_instances, scrollToAnchor_fn).call(this, __privateGet(this, _anchor));
      }
      get scrolled() {
        return this.getAttribute("flow") === "scrolled";
      }
      get scrollProp() {
        const { scrolled } = this;
        return __privateGet(this, _vertical2) ? scrolled ? "scrollLeft" : "scrollTop" : scrolled ? "scrollTop" : "scrollLeft";
      }
      get sideProp() {
        const { scrolled } = this;
        return __privateGet(this, _vertical2) ? scrolled ? "width" : "height" : scrolled ? "height" : "width";
      }
      get size() {
        return __privateGet(this, _container).getBoundingClientRect()[this.sideProp];
      }
      get viewSize() {
        return __privateGet(this, _view).element.getBoundingClientRect()[this.sideProp];
      }
      get start() {
        return Math.abs(__privateGet(this, _container)[this.scrollProp]);
      }
      get end() {
        return this.start + this.size;
      }
      get page() {
        return Math.floor((this.start + this.end) / 2 / this.size);
      }
      get pages() {
        return Math.round(this.viewSize / this.size);
      }
      // this is the current position of the container
      get containerPosition() {
        return __privateGet(this, _container)[this.scrollProp];
      }
      // this is the new position of the containr
      set containerPosition(newVal) {
        __privateGet(this, _container)[this.scrollProp] = newVal;
      }
      scrollBy(dx, dy) {
        const delta = __privateGet(this, _vertical2) ? dy : dx;
        const [offset2, a3, b3] = __privateGet(this, _scrollBounds);
        const rtl = __privateGet(this, _rtl2);
        const min = rtl ? offset2 - b3 : offset2 - a3;
        const max = rtl ? offset2 + a3 : offset2 + b3;
        this.containerPosition = Math.max(min, Math.min(
          max,
          this.containerPosition + delta
        ));
      }
      snap(vx, vy) {
        const velocity = __privateGet(this, _vertical2) ? vy : vx;
        const [offset2, a3, b3] = __privateGet(this, _scrollBounds);
        const { start, end, pages, size } = this;
        const min = Math.abs(offset2) - a3;
        const max = Math.abs(offset2) + b3;
        const d2 = velocity * (__privateGet(this, _rtl2) ? -size : size);
        const page2 = Math.floor(
          Math.max(min, Math.min(max, (start + end) / 2 + (isNaN(d2) ? 0 : d2))) / size
        );
        __privateMethod(this, _Paginator_instances, scrollToPage_fn).call(this, page2, "snap").then(() => {
          const dir = page2 <= 0 ? -1 : page2 >= pages - 1 ? 1 : null;
          if (dir) return __privateMethod(this, _Paginator_instances, goTo_fn).call(this, {
            index: __privateMethod(this, _Paginator_instances, adjacentIndex_fn).call(this, dir),
            anchor: dir < 0 ? () => 1 : () => 0
          });
        });
      }
      async scrollToAnchor(anchor, select) {
        return __privateMethod(this, _Paginator_instances, scrollToAnchor_fn).call(this, anchor, select ? "selection" : "navigation");
      }
      async goTo(target) {
        if (__privateGet(this, _locked)) return;
        const resolved = await target;
        if (__privateMethod(this, _Paginator_instances, canGoToIndex_fn).call(this, resolved.index)) return __privateMethod(this, _Paginator_instances, goTo_fn).call(this, resolved);
      }
      get atStart() {
        return __privateMethod(this, _Paginator_instances, adjacentIndex_fn).call(this, -1) == null && this.page <= 1;
      }
      get atEnd() {
        return __privateMethod(this, _Paginator_instances, adjacentIndex_fn).call(this, 1) == null && this.page >= this.pages - 2;
      }
      async prev(distance) {
        return await __privateMethod(this, _Paginator_instances, turnPage_fn).call(this, -1, distance);
      }
      async next(distance) {
        return await __privateMethod(this, _Paginator_instances, turnPage_fn).call(this, 1, distance);
      }
      prevSection() {
        return this.goTo({ index: __privateMethod(this, _Paginator_instances, adjacentIndex_fn).call(this, -1) });
      }
      nextSection() {
        return this.goTo({ index: __privateMethod(this, _Paginator_instances, adjacentIndex_fn).call(this, 1) });
      }
      firstSection() {
        const index = this.sections.findIndex((section) => section.linear !== "no");
        return this.goTo({ index });
      }
      lastSection() {
        const index = this.sections.findLastIndex((section) => section.linear !== "no");
        return this.goTo({ index });
      }
      getContents() {
        if (__privateGet(this, _view)) return [{
          index: __privateGet(this, _index2),
          overlayer: __privateGet(this, _view).overlayer,
          doc: __privateGet(this, _view).document
        }];
        return [];
      }
      setStyles(styles) {
        __privateSet(this, _styles, styles);
        const $$styles = __privateGet(this, _styleMap).get(__privateGet(this, _view)?.document);
        if (!$$styles) return;
        const [$beforeStyle, $style] = $$styles;
        if (Array.isArray(styles)) {
          const [beforeStyle, style2] = styles;
          $beforeStyle.textContent = beforeStyle;
          $style.textContent = style2;
        } else $style.textContent = styles;
        requestAnimationFrame(() => {
          __privateMethod(this, _Paginator_instances, replaceBackground_fn).call(this, __privateGet(this, _view).docBackground, this.columnCount);
        });
        __privateGet(this, _view)?.document?.fonts?.ready?.then(() => __privateGet(this, _view).expand());
      }
      focusView() {
        __privateGet(this, _view).document.defaultView.focus();
      }
      destroy() {
        __privateGet(this, _observer3).unobserve(this);
        __privateGet(this, _view).destroy();
        __privateSet(this, _view, null);
        this.sections[__privateGet(this, _index2)]?.unload?.();
        __privateGet(this, _mediaQuery).removeEventListener("change", __privateGet(this, _mediaQueryListener));
      }
    };
    _root2 = new WeakMap();
    _observer3 = new WeakMap();
    _top = new WeakMap();
    _background = new WeakMap();
    _container = new WeakMap();
    _header = new WeakMap();
    _footer = new WeakMap();
    _view = new WeakMap();
    _vertical2 = new WeakMap();
    _rtl2 = new WeakMap();
    _margin = new WeakMap();
    _index2 = new WeakMap();
    _anchor = new WeakMap();
    _justAnchored = new WeakMap();
    _locked = new WeakMap();
    _styles = new WeakMap();
    _styleMap = new WeakMap();
    _mediaQuery = new WeakMap();
    _mediaQueryListener = new WeakMap();
    _scrollBounds = new WeakMap();
    _touchState = new WeakMap();
    _touchScrolled = new WeakMap();
    _lastVisibleRange = new WeakMap();
    _Paginator_instances = new WeakSet();
    createView_fn = function() {
      if (__privateGet(this, _view)) {
        __privateGet(this, _view).destroy();
        __privateGet(this, _container).removeChild(__privateGet(this, _view).element);
      }
      __privateSet(this, _view, new View({
        container: this,
        onExpand: () => __privateMethod(this, _Paginator_instances, scrollToAnchor_fn).call(this, __privateGet(this, _anchor))
      }));
      __privateGet(this, _container).append(__privateGet(this, _view).element);
      return __privateGet(this, _view);
    };
    replaceBackground_fn = function(background, columnCount) {
      const doc = __privateGet(this, _view)?.document;
      if (!doc) return;
      const htmlStyle = doc.defaultView.getComputedStyle(doc.documentElement);
      const themeBgColor = htmlStyle.getPropertyValue("--theme-bg-color");
      if (background && themeBgColor) {
        const parsedBackground = background.split(/\s(?=(?:url|rgb|hsl|#[0-9a-fA-F]{3,6}))/);
        parsedBackground[0] = themeBgColor;
        background = parsedBackground.join(" ");
      }
      if (/cover.*fixed|fixed.*cover/.test(background)) {
        background = background.replace("cover", "auto 100%").replace("fixed", "");
      }
      __privateGet(this, _background).innerHTML = "";
      __privateGet(this, _background).style.display = "grid";
      __privateGet(this, _background).style.gridTemplateColumns = `repeat(${columnCount}, 1fr)`;
      for (let i3 = 0; i3 < columnCount; i3++) {
        const column = document.createElement("div");
        column.style.background = background;
        column.style.width = "100%";
        column.style.height = "100%";
        __privateGet(this, _background).appendChild(column);
      }
    };
    beforeRender_fn = function({ vertical, rtl, background }) {
      __privateSet(this, _vertical2, vertical);
      __privateSet(this, _rtl2, rtl);
      __privateGet(this, _top).classList.toggle("vertical", vertical);
      const { width, height } = __privateGet(this, _container).getBoundingClientRect();
      const size = vertical ? height : width;
      const style2 = getComputedStyle(__privateGet(this, _top));
      const maxInlineSize = parseFloat(style2.getPropertyValue("--_max-inline-size"));
      const maxColumnCount = parseInt(style2.getPropertyValue("--_max-column-count-spread"));
      const margin = parseFloat(style2.getPropertyValue("--_margin"));
      __privateSet(this, _margin, margin);
      const g3 = parseFloat(style2.getPropertyValue("--_gap")) / 100;
      const gap = -g3 / (g3 - 1) * size;
      const flow = this.getAttribute("flow");
      if (flow === "scrolled") {
        this.setAttribute("dir", vertical ? "rtl" : "ltr");
        __privateGet(this, _top).style.padding = "0";
        const columnWidth2 = maxInlineSize;
        this.heads = null;
        this.feet = null;
        __privateGet(this, _header).replaceChildren();
        __privateGet(this, _footer).replaceChildren();
        return { flow, margin, gap, columnWidth: columnWidth2 };
      }
      const divisor = Math.min(maxColumnCount, Math.ceil(size / maxInlineSize));
      const columnWidth = vertical ? size / divisor - margin : size / divisor - gap;
      this.setAttribute("dir", rtl ? "rtl" : "ltr");
      this.columnCount = divisor;
      __privateMethod(this, _Paginator_instances, replaceBackground_fn).call(this, background, this.columnCount);
      const marginalDivisor = vertical ? Math.min(2, Math.ceil(width / maxInlineSize)) : divisor;
      const marginalStyle = {
        gridTemplateColumns: `repeat(${marginalDivisor}, 1fr)`,
        gap: `${gap}px`,
        direction: this.bookDir === "rtl" ? "rtl" : "ltr"
      };
      Object.assign(__privateGet(this, _header).style, marginalStyle);
      Object.assign(__privateGet(this, _footer).style, marginalStyle);
      const heads = makeMarginals(marginalDivisor, "head");
      const feet = makeMarginals(marginalDivisor, "foot");
      this.heads = heads.map((el) => el.children[0]);
      this.feet = feet.map((el) => el.children[0]);
      __privateGet(this, _header).replaceChildren(...heads);
      __privateGet(this, _footer).replaceChildren(...feet);
      return { height, width, margin, gap, columnWidth };
    };
    onTouchStart_fn = function(e3) {
      const touch = e3.changedTouches[0];
      __privateSet(this, _touchState, {
        x: touch?.screenX,
        y: touch?.screenY,
        t: e3.timeStamp,
        vx: 0,
        xy: 0
      });
    };
    onTouchMove_fn = function(e3) {
      const state = __privateGet(this, _touchState);
      if (state.pinched) return;
      state.pinched = globalThis.visualViewport.scale > 1;
      if (this.scrolled || state.pinched) return;
      if (e3.touches.length > 1) {
        if (__privateGet(this, _touchScrolled)) e3.preventDefault();
        return;
      }
      const doc = __privateGet(this, _view)?.document;
      const selection = doc?.getSelection();
      if (selection && selection.rangeCount > 0 && !selection.isCollapsed) {
        return;
      }
      e3.preventDefault();
      const touch = e3.changedTouches[0];
      const x3 = touch.screenX, y3 = touch.screenY;
      const dx = state.x - x3, dy = state.y - y3;
      const dt2 = e3.timeStamp - state.t;
      state.x = x3;
      state.y = y3;
      state.t = e3.timeStamp;
      state.vx = dx / dt2;
      state.vy = dy / dt2;
      __privateSet(this, _touchScrolled, true);
      if (Math.abs(dx) >= Math.abs(dy)) {
        this.scrollBy(dx, 0);
      } else if (Math.abs(dy) > Math.abs(dx)) {
        this.scrollBy(0, dy);
      }
    };
    onTouchEnd_fn = function() {
      __privateSet(this, _touchScrolled, false);
      if (this.scrolled) return;
      requestAnimationFrame(() => {
        if (globalThis.visualViewport.scale === 1)
          this.snap(__privateGet(this, _touchState).vx, __privateGet(this, _touchState).vy);
      });
    };
    // allows one to process rects as if they were LTR and horizontal
    getRectMapper_fn = function() {
      if (this.scrolled) {
        const size = this.viewSize;
        const margin = __privateGet(this, _margin);
        return __privateGet(this, _vertical2) ? ({ left, right }) => ({ left: size - right - margin, right: size - left - margin }) : ({ top, bottom }) => ({ left: top + margin, right: bottom + margin });
      }
      const pxSize = this.pages * this.size;
      return __privateGet(this, _rtl2) ? ({ left, right }) => ({ left: pxSize - right, right: pxSize - left }) : __privateGet(this, _vertical2) ? ({ top, bottom }) => ({ left: top, right: bottom }) : (f3) => f3;
    };
    scrollToRect_fn = async function(rect, reason) {
      if (this.scrolled) {
        const offset3 = __privateMethod(this, _Paginator_instances, getRectMapper_fn).call(this)(rect).left - __privateGet(this, _margin);
        return __privateMethod(this, _Paginator_instances, scrollTo_fn).call(this, offset3, reason);
      }
      const offset2 = __privateMethod(this, _Paginator_instances, getRectMapper_fn).call(this)(rect).left;
      return __privateMethod(this, _Paginator_instances, scrollToPage_fn).call(this, Math.floor(offset2 / this.size) + (__privateGet(this, _rtl2) ? -1 : 1), reason);
    };
    scrollTo_fn = async function(offset2, reason, smooth) {
      const { size } = this;
      if (this.containerPosition === offset2) {
        __privateSet(this, _scrollBounds, [offset2, this.atStart ? 0 : size, this.atEnd ? 0 : size]);
        __privateMethod(this, _Paginator_instances, afterScroll_fn).call(this, reason);
        return;
      }
      if (this.scrolled && __privateGet(this, _vertical2)) offset2 = -offset2;
      if ((reason === "snap" || smooth) && this.hasAttribute("animated")) return animate(
        this.containerPosition,
        offset2,
        300,
        easeOutQuad,
        (x3) => this.containerPosition = x3
      ).then(() => {
        __privateSet(this, _scrollBounds, [offset2, this.atStart ? 0 : size, this.atEnd ? 0 : size]);
        __privateMethod(this, _Paginator_instances, afterScroll_fn).call(this, reason);
      });
      else {
        this.containerPosition = offset2;
        __privateSet(this, _scrollBounds, [offset2, this.atStart ? 0 : size, this.atEnd ? 0 : size]);
        __privateMethod(this, _Paginator_instances, afterScroll_fn).call(this, reason);
      }
    };
    scrollToPage_fn = async function(page2, reason, smooth) {
      const offset2 = this.size * (__privateGet(this, _rtl2) ? -page2 : page2);
      return __privateMethod(this, _Paginator_instances, scrollTo_fn).call(this, offset2, reason, smooth);
    };
    scrollToAnchor_fn = async function(anchor, reason = "anchor") {
      __privateSet(this, _anchor, anchor);
      const rects = uncollapse(anchor)?.getClientRects?.();
      if (rects) {
        const rect = Array.from(rects).find((r3) => r3.width > 0 && r3.height > 0) || rects[0];
        if (!rect) return;
        await __privateMethod(this, _Paginator_instances, scrollToRect_fn).call(this, rect, reason);
        return;
      }
      if (this.scrolled) {
        await __privateMethod(this, _Paginator_instances, scrollTo_fn).call(this, anchor * this.viewSize, reason);
        return;
      }
      const { pages } = this;
      if (!pages) return;
      const textPages = pages - 2;
      const newPage = Math.round(anchor * (textPages - 1));
      await __privateMethod(this, _Paginator_instances, scrollToPage_fn).call(this, newPage + 1, reason);
    };
    getVisibleRange_fn = function() {
      if (this.scrolled) return getVisibleRange(
        __privateGet(this, _view).document,
        this.start + __privateGet(this, _margin),
        this.end - __privateGet(this, _margin),
        __privateMethod(this, _Paginator_instances, getRectMapper_fn).call(this)
      );
      const size = __privateGet(this, _rtl2) ? -this.size : this.size;
      return getVisibleRange(
        __privateGet(this, _view).document,
        this.start - size,
        this.end - size,
        __privateMethod(this, _Paginator_instances, getRectMapper_fn).call(this)
      );
    };
    afterScroll_fn = function(reason) {
      const range = __privateMethod(this, _Paginator_instances, getVisibleRange_fn).call(this);
      __privateSet(this, _lastVisibleRange, range);
      if (reason !== "selection" && reason !== "navigation" && reason !== "anchor")
        __privateSet(this, _anchor, range);
      else __privateSet(this, _justAnchored, true);
      const index = __privateGet(this, _index2);
      const detail = { reason, range, index };
      if (this.scrolled) detail.fraction = this.start / this.viewSize;
      else if (this.pages > 0) {
        const { page: page2, pages } = this;
        __privateGet(this, _header).style.visibility = page2 > 1 ? "visible" : "hidden";
        detail.fraction = (page2 - 1) / (pages - 2);
        detail.size = 1 / (pages - 2);
      }
      this.dispatchEvent(new CustomEvent("relocate", { detail }));
    };
    display_fn = async function(promise) {
      const { index, src, anchor, onLoad, select } = await promise;
      __privateSet(this, _index2, index);
      const hasFocus = __privateGet(this, _view)?.document?.hasFocus();
      if (src) {
        const view = __privateMethod(this, _Paginator_instances, createView_fn).call(this);
        const afterLoad = (doc) => {
          if (doc.head) {
            const $styleBefore = doc.createElement("style");
            doc.head.prepend($styleBefore);
            const $style = doc.createElement("style");
            doc.head.append($style);
            __privateGet(this, _styleMap).set(doc, [$styleBefore, $style]);
          }
          onLoad?.({ doc, index });
        };
        const beforeRender = __privateMethod(this, _Paginator_instances, beforeRender_fn).bind(this);
        await view.load(src, afterLoad, beforeRender);
        this.dispatchEvent(new CustomEvent("create-overlayer", {
          detail: {
            doc: view.document,
            index,
            attach: (overlayer) => view.overlayer = overlayer
          }
        }));
        __privateSet(this, _view, view);
      }
      await this.scrollToAnchor((typeof anchor === "function" ? anchor(__privateGet(this, _view).document) : anchor) ?? 0, select);
      if (hasFocus) this.focusView();
    };
    canGoToIndex_fn = function(index) {
      return index >= 0 && index <= this.sections.length - 1;
    };
    goTo_fn = async function({ index, anchor, select }) {
      if (index === __privateGet(this, _index2)) await __privateMethod(this, _Paginator_instances, display_fn).call(this, { index, anchor, select });
      else {
        const oldIndex = __privateGet(this, _index2);
        const onLoad = (detail) => {
          this.sections[oldIndex]?.unload?.();
          this.setStyles(__privateGet(this, _styles));
          this.dispatchEvent(new CustomEvent("load", { detail }));
        };
        await __privateMethod(this, _Paginator_instances, display_fn).call(this, Promise.resolve(this.sections[index].load()).then((src) => ({ index, src, anchor, onLoad, select })).catch((e3) => {
          console.warn(e3);
          console.warn(new Error(`Failed to load section ${index}`));
          return {};
        }));
      }
    };
    scrollPrev_fn = function(distance) {
      if (!__privateGet(this, _view)) return true;
      if (this.scrolled) {
        if (this.start > 0) return __privateMethod(this, _Paginator_instances, scrollTo_fn).call(this, Math.max(0, this.start - (distance ?? this.size)), null, true);
        return !this.atStart;
      }
      if (this.atStart) return;
      const page2 = this.page - 1;
      return __privateMethod(this, _Paginator_instances, scrollToPage_fn).call(this, page2, "page", true).then(() => page2 <= 0);
    };
    scrollNext_fn = function(distance) {
      if (!__privateGet(this, _view)) return true;
      if (this.scrolled) {
        if (this.viewSize - this.end > 2) return __privateMethod(this, _Paginator_instances, scrollTo_fn).call(this, Math.min(this.viewSize, distance ? this.start + distance : this.end), null, true);
        return !this.atEnd;
      }
      if (this.atEnd) return;
      const page2 = this.page + 1;
      const pages = this.pages;
      return __privateMethod(this, _Paginator_instances, scrollToPage_fn).call(this, page2, "page", true).then(() => page2 >= pages - 1);
    };
    adjacentIndex_fn = function(dir) {
      for (let index = __privateGet(this, _index2) + dir; __privateMethod(this, _Paginator_instances, canGoToIndex_fn).call(this, index); index += dir)
        if (this.sections[index]?.linear !== "no") return index;
    };
    turnPage_fn = async function(dir, distance) {
      if (__privateGet(this, _locked)) return;
      __privateSet(this, _locked, true);
      const prev = dir === -1;
      const shouldGo = await (prev ? __privateMethod(this, _Paginator_instances, scrollPrev_fn).call(this, distance) : __privateMethod(this, _Paginator_instances, scrollNext_fn).call(this, distance));
      if (shouldGo) await __privateMethod(this, _Paginator_instances, goTo_fn).call(this, {
        index: __privateMethod(this, _Paginator_instances, adjacentIndex_fn).call(this, dir),
        anchor: prev ? () => 1 : () => 0
      });
      if (shouldGo || !this.hasAttribute("animated")) await wait(100);
      __privateSet(this, _locked, false);
    };
    __publicField(Paginator, "observedAttributes", [
      "flow",
      "gap",
      "margin",
      "max-inline-size",
      "max-block-size",
      "max-column-count"
    ]);
    customElements.define("foliate-paginator", Paginator);
  }
});

// node_modules/foliate-js/search.js
var search_exports = {};
__export(search_exports, {
  search: () => search,
  searchMatcher: () => searchMatcher
});
var CONTEXT_LENGTH2, normalizeWhitespace3, makeExcerpt, simpleSearch, segmenterSearch, search, searchMatcher;
var init_search = __esm({
  "node_modules/foliate-js/search.js"() {
    CONTEXT_LENGTH2 = 50;
    normalizeWhitespace3 = (str) => str.replace(/\s+/g, " ");
    makeExcerpt = (strs, { startIndex, startOffset, endIndex, endOffset }) => {
      const start = strs[startIndex];
      const end = strs[endIndex];
      const match = start === end ? start.slice(startOffset, endOffset) : start.slice(startOffset) + strs.slice(start + 1, end).join("") + end.slice(0, endOffset);
      const trimmedStart = normalizeWhitespace3(start.slice(0, startOffset)).trimStart();
      const trimmedEnd = normalizeWhitespace3(end.slice(endOffset)).trimEnd();
      const ellipsisPre = trimmedStart.length < CONTEXT_LENGTH2 ? "" : "\u2026";
      const ellipsisPost = trimmedEnd.length < CONTEXT_LENGTH2 ? "" : "\u2026";
      const pre = `${ellipsisPre}${trimmedStart.slice(-CONTEXT_LENGTH2)}`;
      const post = `${trimmedEnd.slice(0, CONTEXT_LENGTH2)}${ellipsisPost}`;
      return { pre, match, post };
    };
    simpleSearch = function* (strs, query, options = {}) {
      const { locales = "en", sensitivity } = options;
      const matchCase = sensitivity === "variant";
      const haystack = strs.join("");
      const lowerHaystack = matchCase ? haystack : haystack.toLocaleLowerCase(locales);
      const needle = matchCase ? query : query.toLocaleLowerCase(locales);
      const needleLength = needle.length;
      let index = -1;
      let strIndex = -1;
      let sum = 0;
      do {
        index = lowerHaystack.indexOf(needle, index + 1);
        if (index > -1) {
          while (sum <= index) sum += strs[++strIndex].length;
          const startIndex = strIndex;
          const startOffset = index - (sum - strs[strIndex].length);
          const end = index + needleLength;
          while (sum <= end) sum += strs[++strIndex].length;
          const endIndex = strIndex;
          const endOffset = end - (sum - strs[strIndex].length);
          const range = { startIndex, startOffset, endIndex, endOffset };
          yield { range, excerpt: makeExcerpt(strs, range) };
        }
      } while (index > -1);
    };
    segmenterSearch = function* (strs, query, options = {}) {
      const { locales = "en", granularity = "word", sensitivity = "base" } = options;
      let segmenter, collator;
      try {
        segmenter = new Intl.Segmenter(locales, { usage: "search", granularity });
        collator = new Intl.Collator(locales, { sensitivity });
      } catch (e3) {
        console.warn(e3);
        segmenter = new Intl.Segmenter("en", { usage: "search", granularity });
        collator = new Intl.Collator("en", { sensitivity });
      }
      const queryLength = Array.from(segmenter.segment(query)).length;
      const substrArr = [];
      let strIndex = 0;
      let segments = segmenter.segment(strs[strIndex])[Symbol.iterator]();
      main: while (strIndex < strs.length) {
        while (substrArr.length < queryLength) {
          const { done, value } = segments.next();
          if (done) {
            strIndex++;
            if (strIndex < strs.length) {
              segments = segmenter.segment(strs[strIndex])[Symbol.iterator]();
              continue;
            } else break main;
          }
          const { index, segment } = value;
          if (!/[^\p{Format}]/u.test(segment)) continue;
          if (/\s/u.test(segment)) {
            if (!/\s/u.test(substrArr[substrArr.length - 1]?.segment))
              substrArr.push({ strIndex, index, segment: " " });
            continue;
          }
          value.strIndex = strIndex;
          substrArr.push(value);
        }
        const substr = substrArr.map((x3) => x3.segment).join("");
        if (collator.compare(query, substr) === 0) {
          const endIndex = strIndex;
          const lastSeg = substrArr[substrArr.length - 1];
          const endOffset = lastSeg.index + lastSeg.segment.length;
          const startIndex = substrArr[0].strIndex;
          const startOffset = substrArr[0].index;
          const range = { startIndex, startOffset, endIndex, endOffset };
          yield { range, excerpt: makeExcerpt(strs, range) };
        }
        substrArr.shift();
      }
    };
    search = (strs, query, options) => {
      const { granularity = "grapheme", sensitivity = "base" } = options;
      if (!Intl?.Segmenter || granularity === "grapheme" && (sensitivity === "variant" || sensitivity === "accent"))
        return simpleSearch(strs, query, options);
      return segmenterSearch(strs, query, options);
    };
    searchMatcher = (textWalker2, opts) => {
      const { defaultLocale, matchCase, matchDiacritics, matchWholeWords } = opts;
      return function* (doc, query) {
        const iter = textWalker2(doc, function* (strs, makeRange2) {
          for (const result of search(strs, query, {
            locales: doc.body.lang || doc.documentElement.lang || defaultLocale || "en",
            granularity: matchWholeWords ? "word" : "grapheme",
            sensitivity: matchDiacritics && matchCase ? "variant" : matchDiacritics && !matchCase ? "accent" : !matchDiacritics && matchCase ? "case" : "base"
          })) {
            const { startIndex, startOffset, endIndex, endOffset } = result.range;
            result.range = makeRange2(startIndex, startOffset, endIndex, endOffset);
            yield result;
          }
        });
        for (const result of iter) yield result;
      };
    };
  }
});

// node_modules/foliate-js/tts.js
var tts_exports = {};
__export(tts_exports, {
  TTS: () => TTS
});
function* getBlocks(doc) {
  let last;
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const name = node.tagName.toLowerCase();
    if (blockTags.has(name)) {
      if (last) {
        last.setEndBefore(node);
        if (!rangeIsEmpty(last)) yield last;
      }
      last = doc.createRange();
      last.setStart(node, 0);
    }
  }
  if (!last) {
    last = doc.createRange();
    last.setStart(doc.body.firstChild ?? doc.body, 0);
  }
  last.setEndAfter(doc.body.lastChild ?? doc.body);
  if (!rangeIsEmpty(last)) yield last;
}
var NS3, blockTags, getLang, getAlphabet, getSegmenter, fragmentToSSML, getFragmentWithMarks, rangeIsEmpty, _arr, _iter, _index3, _f, ListIterator, _list, _ranges, _lastMark, _serializer, _TTS_instances, getMarkElement_fn, speak_fn, TTS;
var init_tts = __esm({
  "node_modules/foliate-js/tts.js"() {
    NS3 = {
      XML: "http://www.w3.org/XML/1998/namespace",
      SSML: "http://www.w3.org/2001/10/synthesis"
    };
    blockTags = /* @__PURE__ */ new Set([
      "article",
      "aside",
      "audio",
      "blockquote",
      "caption",
      "details",
      "dialog",
      "div",
      "dl",
      "dt",
      "dd",
      "figure",
      "footer",
      "form",
      "figcaption",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "header",
      "hgroup",
      "hr",
      "li",
      "main",
      "math",
      "nav",
      "ol",
      "p",
      "pre",
      "section",
      "tr"
    ]);
    getLang = (el) => {
      const x3 = el.lang || el?.getAttributeNS?.(NS3.XML, "lang");
      return x3 ? x3 : el.parentElement ? getLang(el.parentElement) : null;
    };
    getAlphabet = (el) => {
      const x3 = el?.getAttributeNS?.(NS3.XML, "lang");
      return x3 ? x3 : el.parentElement ? getAlphabet(el.parentElement) : null;
    };
    getSegmenter = (lang = "en", granularity = "word") => {
      const segmenter = new Intl.Segmenter(lang, { granularity });
      const granularityIsWord = granularity === "word";
      return function* (strs, makeRange2) {
        const str = strs.join("").replace(/\r\n/g, "  ").replace(/\r/g, " ").replace(/\n/g, " ");
        let name = 0;
        let strIndex = -1;
        let sum = 0;
        const rawSegments = Array.from(segmenter.segment(str));
        const mergedSegments = [];
        for (let i3 = 0; i3 < rawSegments.length; i3++) {
          const current = rawSegments[i3];
          const next = rawSegments[i3 + 1];
          const segment = current.segment.trim();
          const nextSegment = next?.segment?.trim();
          const endsWithAbbr = /(?:^|\s)([A-Z][a-z]{1,5})\.$/.test(segment);
          const nextStartsWithCapital = /^[A-Z]/.test(nextSegment || "");
          if (endsWithAbbr && nextStartsWithCapital) {
            const mergedSegment = {
              index: current.index,
              segment: current.segment + (next?.segment || ""),
              isWordLike: true
            };
            mergedSegments.push(mergedSegment);
            i3++;
          } else {
            mergedSegments.push(current);
          }
        }
        for (const { index, segment, isWordLike } of mergedSegments) {
          if (granularityIsWord && !isWordLike) continue;
          while (sum <= index) sum += strs[++strIndex].length;
          const startIndex = strIndex;
          const startOffset = index - (sum - strs[strIndex].length);
          const end = index + segment.length - 1;
          if (end < str.length) while (sum <= end) sum += strs[++strIndex].length;
          const endIndex = strIndex;
          const endOffset = end - (sum - strs[strIndex].length) + 1;
          yield [
            (name++).toString(),
            makeRange2(startIndex, startOffset, endIndex, endOffset)
          ];
        }
      };
    };
    fragmentToSSML = (fragment, inherited) => {
      const ssml = document.implementation.createDocument(NS3.SSML, "speak");
      const { lang } = inherited;
      if (lang) ssml.documentElement.setAttributeNS(NS3.XML, "lang", lang);
      const convert = (node, parent, inheritedAlphabet) => {
        if (!node) return;
        if (node.nodeType === 3) return ssml.createTextNode(node.textContent);
        if (node.nodeType === 4) return ssml.createCDATASection(node.textContent);
        if (node.nodeType !== 1) return;
        let el;
        const nodeName = node.nodeName.toLowerCase();
        if (nodeName === "foliate-mark") {
          el = ssml.createElementNS(NS3.SSML, "mark");
          el.setAttribute("name", node.dataset.name);
        } else if (nodeName === "br")
          el = ssml.createElementNS(NS3.SSML, "break");
        else if (nodeName === "em" || nodeName === "strong")
          el = ssml.createElementNS(NS3.SSML, "emphasis");
        const lang2 = node.lang || node.getAttributeNS(NS3.XML, "lang");
        if (lang2) {
          if (!el) el = ssml.createElementNS(NS3.SSML, "lang");
          el.setAttributeNS(NS3.XML, "lang", lang2);
        }
        const alphabet = node.getAttributeNS(NS3.SSML, "alphabet") || inheritedAlphabet;
        if (!el) {
          const ph = node.getAttributeNS(NS3.SSML, "ph");
          if (ph) {
            el = ssml.createElementNS(NS3.SSML, "phoneme");
            if (alphabet) el.setAttribute("alphabet", alphabet);
            el.setAttribute("ph", ph);
          }
        }
        if (!el) el = parent;
        let child = node.firstChild;
        while (child) {
          const childEl = convert(child, el, alphabet);
          if (childEl && el !== childEl) el.append(childEl);
          child = child.nextSibling;
        }
        return el;
      };
      convert(fragment.firstChild, ssml.documentElement, inherited.alphabet);
      return ssml;
    };
    getFragmentWithMarks = (range, textWalker2, granularity) => {
      const lang = getLang(range.commonAncestorContainer);
      const alphabet = getAlphabet(range.commonAncestorContainer);
      const segmenter = getSegmenter(lang, granularity);
      const fragment = range.cloneContents();
      const entries = [...textWalker2(range, segmenter)];
      const fragmentEntries = [...textWalker2(fragment, segmenter)];
      for (const [name, range2] of fragmentEntries) {
        const mark = document.createElement("foliate-mark");
        mark.dataset.name = name;
        range2.insertNode(mark);
      }
      const ssml = fragmentToSSML(fragment, { lang, alphabet });
      return { entries, ssml };
    };
    rangeIsEmpty = (range) => !range.toString().trim();
    ListIterator = class {
      constructor(iter, f3 = (x3) => x3) {
        __privateAdd(this, _arr, []);
        __privateAdd(this, _iter);
        __privateAdd(this, _index3, -1);
        __privateAdd(this, _f);
        __privateSet(this, _iter, iter);
        __privateSet(this, _f, f3);
      }
      current() {
        if (__privateGet(this, _arr)[__privateGet(this, _index3)]) return __privateGet(this, _f).call(this, __privateGet(this, _arr)[__privateGet(this, _index3)]);
      }
      first() {
        const newIndex = 0;
        if (__privateGet(this, _arr)[newIndex]) {
          __privateSet(this, _index3, newIndex);
          return __privateGet(this, _f).call(this, __privateGet(this, _arr)[newIndex]);
        }
      }
      prev() {
        const newIndex = __privateGet(this, _index3) - 1;
        if (__privateGet(this, _arr)[newIndex]) {
          __privateSet(this, _index3, newIndex);
          return __privateGet(this, _f).call(this, __privateGet(this, _arr)[newIndex]);
        }
      }
      next() {
        const newIndex = __privateGet(this, _index3) + 1;
        if (__privateGet(this, _arr)[newIndex]) {
          __privateSet(this, _index3, newIndex);
          return __privateGet(this, _f).call(this, __privateGet(this, _arr)[newIndex]);
        }
        while (true) {
          const { done, value } = __privateGet(this, _iter).next();
          if (done) break;
          __privateGet(this, _arr).push(value);
          if (__privateGet(this, _arr)[newIndex]) {
            __privateSet(this, _index3, newIndex);
            return __privateGet(this, _f).call(this, __privateGet(this, _arr)[newIndex]);
          }
        }
      }
      find(f3) {
        const index = __privateGet(this, _arr).findIndex((x3) => f3(x3));
        if (index > -1) {
          __privateSet(this, _index3, index);
          return __privateGet(this, _f).call(this, __privateGet(this, _arr)[index]);
        }
        while (true) {
          const { done, value } = __privateGet(this, _iter).next();
          if (done) break;
          __privateGet(this, _arr).push(value);
          if (f3(value)) {
            __privateSet(this, _index3, __privateGet(this, _arr).length - 1);
            return __privateGet(this, _f).call(this, value);
          }
        }
      }
    };
    _arr = new WeakMap();
    _iter = new WeakMap();
    _index3 = new WeakMap();
    _f = new WeakMap();
    TTS = class {
      constructor(doc, textWalker2, highlight, granularity) {
        __privateAdd(this, _TTS_instances);
        __privateAdd(this, _list);
        __privateAdd(this, _ranges);
        __privateAdd(this, _lastMark);
        __privateAdd(this, _serializer, new XMLSerializer());
        this.doc = doc;
        this.highlight = highlight;
        __privateSet(this, _list, new ListIterator(getBlocks(doc), (range) => {
          const { entries, ssml } = getFragmentWithMarks(range, textWalker2, granularity);
          __privateSet(this, _ranges, new Map(entries));
          return [ssml, range];
        }));
      }
      start() {
        __privateSet(this, _lastMark, null);
        const [doc] = __privateGet(this, _list).first() ?? [];
        if (!doc) return this.next();
        return __privateMethod(this, _TTS_instances, speak_fn).call(this, doc, (ssml) => __privateMethod(this, _TTS_instances, getMarkElement_fn).call(this, ssml, __privateGet(this, _lastMark)));
      }
      resume() {
        const [doc] = __privateGet(this, _list).current() ?? [];
        if (!doc) return this.next();
        return __privateMethod(this, _TTS_instances, speak_fn).call(this, doc, (ssml) => __privateMethod(this, _TTS_instances, getMarkElement_fn).call(this, ssml, __privateGet(this, _lastMark)));
      }
      prev(paused) {
        __privateSet(this, _lastMark, null);
        const [doc, range] = __privateGet(this, _list).prev() ?? [];
        if (paused && range) this.highlight(range.cloneRange());
        return __privateMethod(this, _TTS_instances, speak_fn).call(this, doc);
      }
      next(paused) {
        __privateSet(this, _lastMark, null);
        const [doc, range] = __privateGet(this, _list).next() ?? [];
        if (paused && range) this.highlight(range.cloneRange());
        return __privateMethod(this, _TTS_instances, speak_fn).call(this, doc);
      }
      from(range) {
        __privateSet(this, _lastMark, null);
        const [doc] = __privateGet(this, _list).find((range_) => range.compareBoundaryPoints(Range.END_TO_START, range_) <= 0);
        let mark;
        for (const [name, range_] of __privateGet(this, _ranges).entries())
          if (range.compareBoundaryPoints(Range.START_TO_START, range_) <= 0) {
            mark = name;
            break;
          }
        return __privateMethod(this, _TTS_instances, speak_fn).call(this, doc, (ssml) => __privateMethod(this, _TTS_instances, getMarkElement_fn).call(this, ssml, mark));
      }
      setMark(mark) {
        const range = __privateGet(this, _ranges).get(mark);
        if (range) {
          __privateSet(this, _lastMark, mark);
          this.highlight(range.cloneRange());
        }
      }
    };
    _list = new WeakMap();
    _ranges = new WeakMap();
    _lastMark = new WeakMap();
    _serializer = new WeakMap();
    _TTS_instances = new WeakSet();
    getMarkElement_fn = function(doc, mark) {
      if (!mark) return null;
      return doc.querySelector(`mark[name="${CSS.escape(mark)}"`);
    };
    speak_fn = function(doc, getNode) {
      if (!doc) return;
      if (!getNode) return __privateGet(this, _serializer).serializeToString(doc);
      const ssml = document.implementation.createDocument(NS3.SSML, "speak");
      ssml.documentElement.replaceWith(ssml.importNode(doc.documentElement, true));
      let node = getNode(ssml)?.previousSibling;
      while (node) {
        const next = node.previousSibling ?? node.parentNode?.previousSibling;
        node.parentNode.removeChild(node);
        node = next;
      }
      return __privateGet(this, _serializer).serializeToString(ssml);
    };
  }
});

// node_modules/foliate-js/view.js
var view_exports = {};
__export(view_exports, {
  NotFoundError: () => NotFoundError,
  ResponseError: () => ResponseError,
  UnsupportedTypeError: () => UnsupportedTypeError,
  View: () => View2,
  makeBook: () => makeBook
});
var SEARCH_PREFIX, isZip, isCBZ, isFB2, isFBZ, makeZipLoader, getFileEntries, makeDirectoryLoader, ResponseError, NotFoundError, UnsupportedTypeError, fetchFile, makeBook, _timeout, _el, _check, _state2, _CursorAutohider, CursorAutohider, _arr2, _index4, History, languageInfo, _root3, _sectionProgress, _tocProgress, _pageProgress, _searchResults, _cursorAutohider, _View_instances, emit_fn, onRelocate_fn, onLoad_fn, handleLinks_fn, getOverlayer_fn, createOverlayer_fn, searchSection_fn, searchBook_fn, View2;
var init_view = __esm({
  "node_modules/foliate-js/view.js"() {
    init_epubcfi();
    init_progress();
    init_overlayer();
    init_text_walker();
    SEARCH_PREFIX = "foliate-search:";
    isZip = async (file) => {
      const arr = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      return arr[0] === 80 && arr[1] === 75 && arr[2] === 3 && arr[3] === 4;
    };
    isCBZ = ({ name, type }) => type === "application/vnd.comicbook+zip" || name.endsWith(".cbz");
    isFB2 = ({ name, type }) => type === "application/x-fictionbook+xml" || name.endsWith(".fb2");
    isFBZ = ({ name, type }) => type === "application/x-zip-compressed-fb2" || name.endsWith(".fb2.zip") || name.endsWith(".fbz");
    makeZipLoader = async (file) => {
      const { configure, ZipReader, BlobReader, TextWriter, BlobWriter } = await Promise.resolve().then(() => (init_zip(), zip_exports));
      configure({ useWebWorkers: false });
      const reader = new ZipReader(new BlobReader(file));
      const entries = await reader.getEntries();
      const map = new Map(entries.map((entry) => [entry.filename, entry]));
      const load = (f3) => (name, ...args) => map.has(name) ? f3(map.get(name), ...args) : null;
      const loadText = load((entry) => entry.getData(new TextWriter()));
      const loadBlob = load((entry, type) => entry.getData(new BlobWriter(type)));
      const getSize = (name) => map.get(name)?.uncompressedSize ?? 0;
      return { entries, loadText, loadBlob, getSize };
    };
    getFileEntries = async (entry) => entry.isFile ? entry : (await Promise.all(Array.from(
      await new Promise((resolve, reject) => entry.createReader().readEntries((entries) => resolve(entries), (error) => reject(error))),
      getFileEntries
    ))).flat();
    makeDirectoryLoader = async (entry) => {
      const entries = await getFileEntries(entry);
      const files = await Promise.all(
        entries.map((entry2) => new Promise((resolve, reject) => entry2.file(
          (file) => resolve([file, entry2.fullPath]),
          (error) => reject(error)
        )))
      );
      const map = new Map(files.map(([file, path]) => [path.replace(entry.fullPath + "/", ""), file]));
      const decoder2 = new TextDecoder();
      const decode = (x3) => x3 ? decoder2.decode(x3) : null;
      const getBuffer = (name) => map.get(name)?.arrayBuffer() ?? null;
      const loadText = async (name) => decode(await getBuffer(name));
      const loadBlob = (name) => map.get(name);
      const getSize = (name) => map.get(name)?.size ?? 0;
      return { loadText, loadBlob, getSize };
    };
    ResponseError = class extends Error {
    };
    NotFoundError = class extends Error {
    };
    UnsupportedTypeError = class extends Error {
    };
    fetchFile = async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new ResponseError(
        `${res.status} ${res.statusText}`,
        { cause: res }
      );
      return new File([await res.blob()], new URL(res.url).pathname);
    };
    makeBook = async (file) => {
      if (typeof file === "string") file = await fetchFile(file);
      let book;
      if (file.isDirectory) {
        const loader = await makeDirectoryLoader(file);
        const { EPUB: EPUB2 } = await Promise.resolve().then(() => (init_epub(), epub_exports));
        book = await new EPUB2(loader).init();
      } else if (!file.size) throw new NotFoundError("File not found");
      else if (await isZip(file)) {
        const loader = await makeZipLoader(file);
        if (isCBZ(file)) {
          const { makeComicBook: makeComicBook2 } = await Promise.resolve().then(() => (init_comic_book(), comic_book_exports));
          book = makeComicBook2(loader, file);
        } else if (isFBZ(file)) {
          const { makeFB2: makeFB22 } = await Promise.resolve().then(() => (init_fb2(), fb2_exports));
          const { entries } = loader;
          const entry = entries.find((entry2) => entry2.filename.endsWith(".fb2"));
          const blob = await loader.loadBlob((entry ?? entries[0]).filename);
          book = await makeFB22(blob);
        } else {
          const { EPUB: EPUB2 } = await Promise.resolve().then(() => (init_epub(), epub_exports));
          book = await new EPUB2(loader).init();
        }
      } else {
        const { isMOBI: isMOBI2, MOBI: MOBI2 } = await Promise.resolve().then(() => (init_mobi(), mobi_exports));
        if (await isMOBI2(file)) {
          const fflate = await Promise.resolve().then(() => (init_fflate(), fflate_exports));
          book = await new MOBI2({ unzlib: fflate.unzlibSync }).open(file);
        } else if (isFB2(file)) {
          const { makeFB2: makeFB22 } = await Promise.resolve().then(() => (init_fb2(), fb2_exports));
          book = await makeFB22(file);
        }
      }
      if (!book) throw new UnsupportedTypeError("File type not supported");
      return book;
    };
    _CursorAutohider = class _CursorAutohider {
      constructor(el, check, state = {}) {
        __privateAdd(this, _timeout);
        __privateAdd(this, _el);
        __privateAdd(this, _check);
        __privateAdd(this, _state2);
        __privateSet(this, _el, el);
        __privateSet(this, _check, check);
        __privateSet(this, _state2, state);
        if (__privateGet(this, _state2).hidden) this.hide();
        __privateGet(this, _el).addEventListener("mousemove", ({ screenX, screenY }) => {
          if (screenX === __privateGet(this, _state2).x && screenY === __privateGet(this, _state2).y) return;
          __privateGet(this, _state2).x = screenX, __privateGet(this, _state2).y = screenY;
          this.show();
          if (__privateGet(this, _timeout)) clearTimeout(__privateGet(this, _timeout));
          if (check()) __privateSet(this, _timeout, setTimeout(this.hide.bind(this), 1e3));
        }, false);
      }
      cloneFor(el) {
        return new _CursorAutohider(el, __privateGet(this, _check), __privateGet(this, _state2));
      }
      hide() {
        __privateGet(this, _el).style.cursor = "none";
        __privateGet(this, _state2).hidden = true;
      }
      show() {
        __privateGet(this, _el).style.removeProperty("cursor");
        __privateGet(this, _state2).hidden = false;
      }
    };
    _timeout = new WeakMap();
    _el = new WeakMap();
    _check = new WeakMap();
    _state2 = new WeakMap();
    CursorAutohider = _CursorAutohider;
    History = class extends EventTarget {
      constructor() {
        super(...arguments);
        __privateAdd(this, _arr2, []);
        __privateAdd(this, _index4, -1);
      }
      pushState(x3) {
        const last = __privateGet(this, _arr2)[__privateGet(this, _index4)];
        if (last === x3 || last?.fraction && last.fraction === x3.fraction) return;
        __privateGet(this, _arr2)[++__privateWrapper(this, _index4)._] = x3;
        __privateGet(this, _arr2).length = __privateGet(this, _index4) + 1;
        this.dispatchEvent(new Event("index-change"));
      }
      replaceState(x3) {
        const index = __privateGet(this, _index4);
        __privateGet(this, _arr2)[index] = x3;
      }
      back() {
        const index = __privateGet(this, _index4);
        if (index <= 0) return;
        const detail = { state: __privateGet(this, _arr2)[index - 1] };
        __privateSet(this, _index4, index - 1);
        this.dispatchEvent(new CustomEvent("popstate", { detail }));
        this.dispatchEvent(new Event("index-change"));
      }
      forward() {
        const index = __privateGet(this, _index4);
        if (index >= __privateGet(this, _arr2).length - 1) return;
        const detail = { state: __privateGet(this, _arr2)[index + 1] };
        __privateSet(this, _index4, index + 1);
        this.dispatchEvent(new CustomEvent("popstate", { detail }));
        this.dispatchEvent(new Event("index-change"));
      }
      get canGoBack() {
        return __privateGet(this, _index4) > 0;
      }
      get canGoForward() {
        return __privateGet(this, _index4) < __privateGet(this, _arr2).length - 1;
      }
      clear() {
        __privateSet(this, _arr2, []);
        __privateSet(this, _index4, -1);
      }
    };
    _arr2 = new WeakMap();
    _index4 = new WeakMap();
    languageInfo = (lang) => {
      if (!lang) return {};
      try {
        const canonical = Intl.getCanonicalLocales(lang)[0];
        const locale = new Intl.Locale(canonical);
        const isCJK = ["zh", "ja", "kr"].includes(locale.language);
        const direction = (locale.getTextInfo?.() ?? locale.textInfo)?.direction;
        return { canonical, locale, isCJK, direction };
      } catch (e3) {
        console.warn(e3);
        return {};
      }
    };
    View2 = class extends HTMLElement {
      constructor() {
        super();
        __privateAdd(this, _View_instances);
        __privateAdd(this, _root3, this.attachShadow({ mode: "closed" }));
        __privateAdd(this, _sectionProgress);
        __privateAdd(this, _tocProgress);
        __privateAdd(this, _pageProgress);
        __privateAdd(this, _searchResults, /* @__PURE__ */ new Map());
        __privateAdd(this, _cursorAutohider, new CursorAutohider(this, () => this.hasAttribute("autohide-cursor")));
        __publicField(this, "isFixedLayout", false);
        __publicField(this, "lastLocation");
        __publicField(this, "history", new History());
        this.history.addEventListener("popstate", ({ detail }) => {
          const resolved = this.resolveNavigation(detail.state);
          this.renderer.goTo(resolved);
        });
      }
      async open(book) {
        if (typeof book === "string" || typeof book.arrayBuffer === "function" || book.isDirectory) book = await makeBook(book);
        this.book = book;
        this.language = languageInfo(book.metadata?.language);
        if (book.splitTOCHref && book.getTOCFragment) {
          const ids = book.sections.map((s3) => s3.id);
          __privateSet(this, _sectionProgress, new SectionProgress(book.sections, 1500, 1600));
          const splitHref = book.splitTOCHref.bind(book);
          const getFragment = book.getTOCFragment.bind(book);
          __privateSet(this, _tocProgress, new TOCProgress());
          await __privateGet(this, _tocProgress).init({
            toc: book.toc ?? [],
            ids,
            splitHref,
            getFragment
          });
          __privateSet(this, _pageProgress, new TOCProgress());
          await __privateGet(this, _pageProgress).init({
            toc: book.pageList ?? [],
            ids,
            splitHref,
            getFragment
          });
        }
        this.isFixedLayout = this.book.rendition?.layout === "pre-paginated";
        if (this.isFixedLayout) {
          await Promise.resolve().then(() => (init_fixed_layout(), fixed_layout_exports));
          this.renderer = document.createElement("foliate-fxl");
        } else {
          await Promise.resolve().then(() => (init_paginator(), paginator_exports));
          this.renderer = document.createElement("foliate-paginator");
        }
        this.renderer.setAttribute("exportparts", "head,foot,filter,container");
        this.renderer.addEventListener("load", (e3) => __privateMethod(this, _View_instances, onLoad_fn).call(this, e3.detail));
        this.renderer.addEventListener("relocate", (e3) => __privateMethod(this, _View_instances, onRelocate_fn).call(this, e3.detail));
        this.renderer.addEventListener("create-overlayer", (e3) => e3.detail.attach(__privateMethod(this, _View_instances, createOverlayer_fn).call(this, e3.detail)));
        this.renderer.open(book);
        __privateGet(this, _root3).append(this.renderer);
        if (book.sections.some((section) => section.mediaOverlay)) {
          const activeClass = book.media.activeClass;
          const playbackActiveClass = book.media.playbackActiveClass;
          this.mediaOverlay = book.getMediaOverlay();
          let lastActive;
          this.mediaOverlay.addEventListener("highlight", (e3) => {
            const resolved = this.resolveNavigation(e3.detail.text);
            this.renderer.goTo(resolved).then(() => {
              const { doc } = this.renderer.getContents().find((x3) => x3.index = resolved.index);
              const el = resolved.anchor(doc);
              el.classList.add(activeClass);
              if (playbackActiveClass) el.ownerDocument.documentElement.classList.add(playbackActiveClass);
              lastActive = new WeakRef(el);
            });
          });
          this.mediaOverlay.addEventListener("unhighlight", () => {
            const el = lastActive?.deref();
            if (el) {
              el.classList.remove(activeClass);
              if (playbackActiveClass) el.ownerDocument.documentElement.classList.remove(playbackActiveClass);
            }
          });
        }
      }
      close() {
        this.renderer?.destroy();
        this.renderer?.remove();
        __privateSet(this, _sectionProgress, null);
        __privateSet(this, _tocProgress, null);
        __privateSet(this, _pageProgress, null);
        __privateSet(this, _searchResults, /* @__PURE__ */ new Map());
        this.lastLocation = null;
        this.history.clear();
        this.tts = null;
        this.mediaOverlay = null;
      }
      goToTextStart() {
        return this.goTo(this.book.landmarks?.find((m3) => m3.type.includes("bodymatter") || m3.type.includes("text"))?.href ?? this.book.sections.findIndex((s3) => s3.linear !== "no"));
      }
      async init({ lastLocation, showTextStart }) {
        const resolved = lastLocation ? this.resolveNavigation(lastLocation) : null;
        if (resolved) {
          await this.renderer.goTo(resolved);
          this.history.pushState(lastLocation);
        } else if (showTextStart) await this.goToTextStart();
        else {
          this.history.pushState(0);
          await this.next();
        }
      }
      async addAnnotation(annotation, remove) {
        const { value } = annotation;
        if (value.startsWith(SEARCH_PREFIX)) {
          const cfi = value.replace(SEARCH_PREFIX, "");
          const { index: index2, anchor: anchor2 } = await this.resolveNavigation(cfi);
          const obj2 = __privateMethod(this, _View_instances, getOverlayer_fn).call(this, index2);
          if (obj2) {
            const { overlayer, doc } = obj2;
            if (remove) {
              overlayer.remove(value);
              return;
            }
            const range = doc ? anchor2(doc) : anchor2;
            overlayer.add(value, range, Overlayer.outline);
          }
          return;
        }
        const { index, anchor } = await this.resolveNavigation(value);
        const obj = __privateMethod(this, _View_instances, getOverlayer_fn).call(this, index);
        if (obj) {
          const { overlayer, doc } = obj;
          overlayer.remove(value);
          if (!remove) {
            const range = doc ? anchor(doc) : anchor;
            const draw = (func, opts) => overlayer.add(value, range, func, opts);
            __privateMethod(this, _View_instances, emit_fn).call(this, "draw-annotation", { draw, annotation, doc, range });
          }
        }
        const label = __privateGet(this, _tocProgress).getProgress(index)?.label ?? "";
        return { index, label };
      }
      deleteAnnotation(annotation) {
        return this.addAnnotation(annotation, true);
      }
      async showAnnotation(annotation) {
        const { value } = annotation;
        const resolved = await this.goTo(value);
        if (resolved) {
          const { index, anchor } = resolved;
          const { doc } = __privateMethod(this, _View_instances, getOverlayer_fn).call(this, index);
          const range = anchor(doc);
          __privateMethod(this, _View_instances, emit_fn).call(this, "show-annotation", { value, index, range });
        }
      }
      getCFI(index, range) {
        const baseCFI = this.book.sections[index].cfi ?? fake.fromIndex(index);
        if (!range) return baseCFI;
        return joinIndir(baseCFI, fromRange(range));
      }
      resolveCFI(cfi) {
        if (this.book.resolveCFI)
          return this.book.resolveCFI(cfi);
        else {
          const parts = parse(cfi);
          const index = fake.toIndex((parts.parent ?? parts).shift());
          const anchor = (doc) => toRange(doc, parts);
          return { index, anchor };
        }
      }
      resolveNavigation(target) {
        try {
          if (typeof target === "number") return { index: target };
          if (typeof target.fraction === "number") {
            const [index, anchor] = __privateGet(this, _sectionProgress).getSection(target.fraction);
            return { index, anchor };
          }
          if (isCFI.test(target)) return this.resolveCFI(target);
          return this.book.resolveHref(target);
        } catch (e3) {
          console.error(e3);
          console.error(`Could not resolve target ${target}`);
        }
      }
      async goTo(target) {
        const resolved = this.resolveNavigation(target);
        try {
          await this.renderer.goTo(resolved);
          this.history.pushState(target);
          return resolved;
        } catch (e3) {
          console.error(e3);
          console.error(`Could not go to ${target}`);
        }
      }
      async goToFraction(frac) {
        const [index, anchor] = __privateGet(this, _sectionProgress).getSection(frac);
        await this.renderer.goTo({ index, anchor });
        this.history.pushState({ fraction: frac });
      }
      async select(target) {
        try {
          const obj = await this.resolveNavigation(target);
          await this.renderer.goTo({ ...obj, select: true });
          this.history.pushState(target);
        } catch (e3) {
          console.error(e3);
          console.error(`Could not go to ${target}`);
        }
      }
      deselect() {
        for (const { doc } of this.renderer.getContents())
          doc.defaultView.getSelection().removeAllRanges();
      }
      getSectionFractions() {
        return (__privateGet(this, _sectionProgress)?.sectionFractions ?? []).map((x3) => x3 + Number.EPSILON);
      }
      getProgressOf(index, range) {
        const tocItem = __privateGet(this, _tocProgress)?.getProgress(index, range);
        const pageItem = __privateGet(this, _pageProgress)?.getProgress(index, range);
        return { tocItem, pageItem };
      }
      async getTOCItemOf(target) {
        try {
          const { index, anchor } = await this.resolveNavigation(target);
          const doc = await this.book.sections[index].createDocument();
          const frag = anchor(doc);
          const isRange = frag instanceof Range;
          const range = isRange ? frag : doc.createRange();
          if (!isRange) range.selectNodeContents(frag);
          return __privateGet(this, _tocProgress).getProgress(index, range);
        } catch (e3) {
          console.error(e3);
          console.error(`Could not get ${target}`);
        }
      }
      async prev(distance) {
        await this.renderer.prev(distance);
      }
      async next(distance) {
        await this.renderer.next(distance);
      }
      goLeft() {
        return this.book.dir === "rtl" ? this.next() : this.prev();
      }
      goRight() {
        return this.book.dir === "rtl" ? this.prev() : this.next();
      }
      async *search(opts) {
        this.clearSearch();
        const { searchMatcher: searchMatcher2 } = await Promise.resolve().then(() => (init_search(), search_exports));
        const { query, index } = opts;
        const matcher = searchMatcher2(
          textWalker,
          { defaultLocale: this.language, ...opts }
        );
        const iter = index != null ? __privateMethod(this, _View_instances, searchSection_fn).call(this, matcher, query, index) : __privateMethod(this, _View_instances, searchBook_fn).call(this, matcher, query);
        const list = [];
        __privateGet(this, _searchResults).set(index, list);
        for await (const result of iter) {
          if (result.subitems) {
            const list2 = result.subitems.map(({ cfi }) => ({ value: SEARCH_PREFIX + cfi }));
            __privateGet(this, _searchResults).set(result.index, list2);
            for (const item of list2) this.addAnnotation(item);
            yield {
              label: __privateGet(this, _tocProgress).getProgress(result.index)?.label ?? "",
              subitems: result.subitems
            };
          } else {
            if (result.cfi) {
              const item = { value: SEARCH_PREFIX + result.cfi };
              list.push(item);
              this.addAnnotation(item);
            }
            yield result;
          }
        }
        yield "done";
      }
      clearSearch() {
        for (const list of __privateGet(this, _searchResults).values())
          for (const item of list) this.deleteAnnotation(item);
        __privateGet(this, _searchResults).clear();
      }
      async initTTS(granularity = "word") {
        const doc = this.renderer.getContents()[0].doc;
        if (this.tts && this.tts.doc === doc) return;
        const { TTS: TTS2 } = await Promise.resolve().then(() => (init_tts(), tts_exports));
        this.tts = new TTS2(doc, textWalker, (range) => this.renderer.scrollToAnchor(range, true), granularity);
      }
      startMediaOverlay() {
        const { index } = this.renderer.getContents()[0];
        return this.mediaOverlay.start(index);
      }
    };
    _root3 = new WeakMap();
    _sectionProgress = new WeakMap();
    _tocProgress = new WeakMap();
    _pageProgress = new WeakMap();
    _searchResults = new WeakMap();
    _cursorAutohider = new WeakMap();
    _View_instances = new WeakSet();
    emit_fn = function(name, detail, cancelable) {
      return this.dispatchEvent(new CustomEvent(name, { detail, cancelable }));
    };
    onRelocate_fn = function({ reason, range, index, fraction, size }) {
      const progress = __privateGet(this, _sectionProgress)?.getProgress(index, fraction, size) ?? {};
      const tocItem = __privateGet(this, _tocProgress)?.getProgress(index, range);
      const pageItem = __privateGet(this, _pageProgress)?.getProgress(index, range);
      const cfi = this.getCFI(index, range);
      this.lastLocation = { ...progress, tocItem, pageItem, cfi, range };
      if (reason === "snap" || reason === "page" || reason === "scroll")
        this.history.replaceState(cfi);
      __privateMethod(this, _View_instances, emit_fn).call(this, "relocate", this.lastLocation);
    };
    onLoad_fn = function({ doc, index }) {
      var _a, _b;
      (_a = doc.documentElement).lang || (_a.lang = this.language.canonical ?? "");
      if (!this.language.isCJK)
        (_b = doc.documentElement).dir || (_b.dir = this.language.direction ?? "");
      __privateMethod(this, _View_instances, handleLinks_fn).call(this, doc, index);
      __privateGet(this, _cursorAutohider).cloneFor(doc.documentElement);
      __privateMethod(this, _View_instances, emit_fn).call(this, "load", { doc, index });
    };
    handleLinks_fn = function(doc, index) {
      const { book } = this;
      const section = book.sections[index];
      doc.addEventListener("click", (e3) => {
        const a3 = e3.target.closest("a[href]");
        if (!a3) return;
        e3.preventDefault();
        const href_ = a3.getAttribute("href");
        const href = section?.resolveHref?.(href_) ?? href_;
        if (book?.isExternal?.(href))
          Promise.resolve(__privateMethod(this, _View_instances, emit_fn).call(this, "external-link", { a: a3, href }, true)).then((x3) => x3 ? globalThis.open(href, "_blank") : null).catch((e4) => console.error(e4));
        else Promise.resolve(__privateMethod(this, _View_instances, emit_fn).call(this, "link", { a: a3, href }, true)).then((x3) => x3 ? this.goTo(href) : null).catch((e4) => console.error(e4));
      });
    };
    getOverlayer_fn = function(index) {
      return this.renderer.getContents().find((x3) => x3.index === index && x3.overlayer);
    };
    createOverlayer_fn = function({ doc, index }) {
      const overlayer = new Overlayer(doc);
      doc.addEventListener("click", (e3) => {
        const [value, range] = overlayer.hitTest(e3);
        if (value && !value.startsWith(SEARCH_PREFIX)) {
          __privateMethod(this, _View_instances, emit_fn).call(this, "show-annotation", { value, index, range });
        }
      }, false);
      const list = __privateGet(this, _searchResults).get(index);
      if (list) for (const item of list) this.addAnnotation(item);
      __privateMethod(this, _View_instances, emit_fn).call(this, "create-overlay", { index });
      return overlayer;
    };
    searchSection_fn = async function* (matcher, query, index) {
      const doc = await this.book.sections[index].createDocument();
      for (const { range, excerpt } of matcher(doc, query))
        yield { cfi: this.getCFI(index, range), excerpt };
    };
    searchBook_fn = async function* (matcher, query) {
      const { sections } = this.book;
      for (const [index, { createDocument }] of sections.entries()) {
        if (!createDocument) continue;
        const doc = await createDocument();
        const subitems = Array.from(matcher(doc, query), ({ range, excerpt }) => ({ cfi: this.getCFI(index, range), excerpt }));
        const progress = (index + 1) / sections.length;
        yield { progress };
        if (subitems.length) yield { index, subitems };
      }
    };
    customElements.define("foliate-view", View2);
  }
});

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => OverlayAnnotationsPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian25 = require("obsidian");

// src/views/anchorRepairView.ts
var import_obsidian = require("obsidian");

// src/anchor/fuzzyMatch.ts
function matchBudget() {
  return { comparisons: 256, cells: 25e4, candidates: 2048, deadline: performance.now() + 8, strict: true };
}
function withinBudget(budget) {
  if (budget.deadline !== void 0 && performance.now() >= budget.deadline) {
    budget.reason = "deadline";
    return false;
  }
  return true;
}
function findBestFuzzyMatch(source, target, expectedStart, budget) {
  if (budget?.strict && (budget.exhausted || !withinBudget(budget) || target.length > 256)) return null;
  const needle = normalize(target);
  if (!needle) {
    return null;
  }
  const exact = budget?.strict ? -1 : source.indexOf(target);
  if (exact >= 0) {
    return {
      startOffset: exact,
      endOffset: exact + target.length,
      confidence: 1
    };
  }
  if (budget?.strict) return scanWindow(source, target, 0, source.length, budget);
  const radius = Math.max(300, target.length * 8);
  const windowStart = Math.max(0, expectedStart - radius);
  const windowEnd = Math.min(source.length, expectedStart + radius + target.length);
  const local = scanWindow(source, target, windowStart, windowEnd, budget);
  if (local && local.confidence >= 0.6) {
    return local;
  }
  return scanWindow(source, target, 0, source.length, budget);
}
function scanWindow(source, target, windowStart, windowEnd, budget) {
  const targetLength = target.length;
  const minLength = Math.max(1, Math.floor(targetLength * 0.75));
  const maxLength = Math.max(minLength, Math.ceil(targetLength * 1.35));
  let best = null;
  let runnerUp = 0;
  const normalizedTarget = normalize(target);
  const frequencies = characterCounts(normalizedTarget);
  for (let start = windowStart; start < windowEnd; start += Math.max(1, Math.floor(targetLength / 8))) {
    for (let length = minLength; length <= maxLength; length += Math.max(1, Math.floor(targetLength / 6))) {
      if (budget && !withinBudget(budget)) return null;
      const end = Math.min(source.length, start + length);
      if (end <= start) {
        continue;
      }
      const candidate = source.slice(start, end);
      const confidence = similarity(normalizedTarget, candidate, frequencies, budget);
      if (budget?.exhausted) return null;
      if (!best || confidence > best.confidence) {
        if (best && best.endOffset <= start) runnerUp = Math.max(runnerUp, best.confidence);
        best = { startOffset: start, endOffset: end, confidence };
      } else if (best.endOffset <= start) {
        runnerUp = Math.max(runnerUp, confidence);
      }
    }
  }
  if (budget?.strict && best && (best.confidence < 0.85 || best.confidence - runnerUp < 0.1)) return null;
  return best && best.confidence >= 0.55 ? best : null;
}
function similarity(left, b3, frequencies, budget) {
  const right = normalize(b3);
  if (budget) {
    const cells = left.length * right.length;
    if (budget.exhausted || budget.comparisons < 1 || budget.cells < cells) {
      budget.exhausted = true;
      if (budget.strict) budget.reason = "distance";
      return 0;
    }
    budget.comparisons--;
    budget.cells -= cells;
  }
  if (!left || !right) return 0;
  const maxDistance = Math.floor(Math.max(left.length, right.length) / 2);
  const differences = new Map(frequencies);
  for (let i3 = 0; i3 < right.length; i3++) differences.set(right[i3], (differences.get(right[i3]) ?? 0) - 1);
  let missing = 0, extra = 0;
  for (const value of differences.values()) {
    if (value > 0) missing += value;
    else extra -= value;
  }
  if (Math.max(missing, extra) > maxDistance) return 0;
  const distance = levenshtein(left, right, maxDistance);
  return 1 - distance / Math.max(left.length, right.length);
}
function characterCounts(value) {
  const counts = /* @__PURE__ */ new Map();
  for (let i3 = 0; i3 < value.length; i3++) counts.set(value[i3], (counts.get(value[i3]) ?? 0) + 1);
  return counts;
}
function normalize(value) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}
function levenshtein(a3, b3, limit) {
  if (Math.abs(a3.length - b3.length) > limit) return limit + 1;
  let previous = Array.from({ length: b3.length + 1 }, (_2, index) => index <= limit ? index : Infinity);
  let current = Array.from({ length: b3.length + 1 }, () => Infinity);
  for (let i3 = 1; i3 <= a3.length; i3 += 1) {
    current[0] = i3;
    const start = Math.max(1, i3 - limit), end = Math.min(b3.length, i3 + limit);
    if (start > 1) current[start - 1] = Infinity;
    let minimum = current[0];
    for (let j2 = start; j2 <= end; j2 += 1) {
      const substitution = previous[j2 - 1] + (a3[i3 - 1] === b3[j2 - 1] ? 0 : 1);
      current[j2] = Math.min(previous[j2] + 1, current[j2 - 1] + 1, substitution);
      minimum = Math.min(minimum, current[j2]);
    }
    if (end < b3.length) current[end + 1] = Infinity;
    if (minimum > limit) return limit + 1;
    [previous, current] = [current, previous];
  }
  return previous[b3.length];
}

// src/anchor/textAnchor.ts
var CONTEXT_LENGTH = 20;
function createTextAnchor(source, startOffset, endOffset) {
  return makeAnchor(normalizeLineEndings(source), startOffset, endOffset);
}
function makeAnchor(normalizedSource, startOffset, endOffset) {
  const start = Math.max(0, Math.min(startOffset, normalizedSource.length));
  const end = Math.max(start, Math.min(endOffset, normalizedSource.length));
  return {
    startOffset: start,
    endOffset: end,
    selectedText: normalizedSource.slice(start, end),
    prefix: normalizedSource.slice(Math.max(0, start - CONTEXT_LENGTH), start),
    suffix: normalizedSource.slice(end, Math.min(normalizedSource.length, end + CONTEXT_LENGTH)),
    isCode: isCodeSelection(normalizedSource, start, end)
  };
}
function resolveTextAnchor(source, anchor, budget = matchBudget()) {
  return locate(normalizeLineEndings(source), anchor, budget);
}
function locate(source, original, budget) {
  if (!original.pending && original.selectedText.trim() && source.slice(original.startOffset, original.endOffset) === original.selectedText) {
    return { anchor: original, orphaned: false, confidence: 1 };
  }
  const anchor = normalizeAnchor(original);
  const { startOffset: start, endOffset: end, selectedText: quote } = anchor;
  const missing = (pending2 = false) => ({
    anchor: pending2 ? { ...original, pending: budget.reason ?? "distance" } : original,
    orphaned: true,
    confidence: 0
  });
  if (!source || !quote.trim()) return missing();
  if (source.slice(start, end) === quote) {
    delete anchor.pending;
    return { anchor, orphaned: false, confidence: 1 };
  }
  if (source.length <= 1024 && budget.candidates && budget.reason === void 0) {
    budget.candidates--;
    const at2 = source.indexOf(quote);
    if (at2 >= 0 && source.indexOf(quote, at2 + 1) < 0) {
      const next2 = { ...original, ...makeAnchor(source, at2, at2 + quote.length) };
      delete next2.pending;
      return { anchor: next2, orphaned: false, confidence: 1 };
    }
  }
  const result = bestQuote(source, anchor, budget);
  if (result === void 0) return missing(true);
  if (result === null) return missing();
  let match = result;
  if (!match) {
    if (quote.length > 256) return missing();
    const fuzzy = findBestFuzzyMatch(source, quote, start, budget);
    if (!fuzzy) return missing(!!budget.reason);
    if (contextScore(source, anchor, fuzzy.startOffset, fuzzy.endOffset) < 0.5) return missing();
    match = fuzzy;
  }
  const next = { ...original, ...makeAnchor(source, match.startOffset, match.endOffset) };
  delete next.pending;
  return { anchor: next, orphaned: false, confidence: match.confidence };
}
function contextScore(source, anchor, start, end) {
  const pre = anchor.prefix.slice(-CONTEXT_LENGTH), post = anchor.suffix.slice(0, CONTEXT_LENGTH);
  let left = 0, right = 0;
  while (left < pre.length && pre[pre.length - 1 - left] === source[start - 1 - left]) left++;
  while (right < post.length && post[right] === source[end + right]) right++;
  return (left / (pre.length || 1) + right / (post.length || 1)) / 2;
}
function bestQuote(source, anchor, budget) {
  const quote = anchor.selectedText;
  if (!quote) return null;
  if (!withinBudget(budget)) return void 0;
  let best = -1, runner = -1, position = -1;
  for (let at2 = source.indexOf(quote); at2 >= 0; at2 = source.indexOf(quote, at2 + 1)) {
    if (!withinBudget(budget)) return void 0;
    if (budget.candidates !== void 0) {
      if (!budget.candidates) {
        budget.reason = "candidates";
        return void 0;
      }
      budget.candidates--;
    }
    const score = contextScore(source, anchor, at2, at2 + quote.length);
    if (score > best) {
      runner = best;
      best = score;
      position = at2;
    } else runner = Math.max(runner, score);
    if (runner === 1) return null;
  }
  if (position < 0) return false;
  if (runner >= 0 && (best < 0.4 || best - runner < 0.15)) return null;
  return { startOffset: position, endOffset: position + quote.length, confidence: 1 };
}
async function relocateDocumentAnchors(source, document2, valid, yieldThread = () => new Promise((resolve) => (typeof window === "undefined" ? globalThis : window).setTimeout(resolve, 0))) {
  const text2 = normalizeLineEndings(source);
  const budget = matchBudget();
  const highlights = document2.highlights.slice(), comments = document2.comments.slice();
  let slice = performance.now(), count = 0;
  for (const items of [highlights, comments]) {
    for (let i3 = 0; i3 < items.length; i3++) {
      if (count >= 128 || performance.now() - slice >= 6) {
        await yieldThread();
        if (!valid()) return null;
        slice = performance.now();
        count = 0;
      }
      count++;
      const item = items[i3];
      if (item.orphaned && !item.anchor.pending) continue;
      const { anchor, orphaned } = locate(text2, item.anchor, budget);
      if (anchor !== item.anchor || !!item.orphaned !== orphaned) items[i3] = { ...item, anchor, orphaned };
    }
  }
  return valid() ? { ...document2, highlights, comments } : null;
}
function normalizeAnchor(anchor) {
  return {
    ...anchor,
    selectedText: normalizeLineEndings(anchor.selectedText),
    prefix: normalizeLineEndings(anchor.prefix),
    suffix: normalizeLineEndings(anchor.suffix)
  };
}
function isCodeSelection(source, start, end) {
  const selectedText = source.slice(start, end);
  return isInsideFencedCode(source, start) || hasCodeIndent(selectedText);
}
function isInsideFencedCode(source, offset2) {
  const before = source.slice(0, offset2);
  const fenceMatches = before.match(/^```/gm);
  return Boolean(fenceMatches && fenceMatches.length % 2 === 1);
}
function hasCodeIndent(text2) {
  return /^[ \t]{2,}/m.test(text2) || /\n[ \t]{2,}\S/.test(text2);
}
function normalizeLineEndings(content) {
  return content.replace(/\r\n/g, "\n");
}

// src/storage/anchorRepair.ts
function related(doc, target) {
  const matches = [...doc.highlights, ...doc.comments].filter((m3) => m3.id === target);
  if (matches.length !== 1 || !target) throw new Error("\u65E0\u6CD5\u552F\u4E00\u786E\u8BA4\u6279\u6CE8");
  const selected = matches[0];
  const same = (m3) => m3.anchor.startOffset === selected.anchor.startOffset && m3.anchor.endOffset === selected.anchor.endOffset && m3.anchor.selectedText === selected.anchor.selectedText;
  const note = doc.comments.find((item) => item.id === target);
  const highlightId = note ? note.highlightId : target;
  const highlight = doc.highlights.find((h3) => h3.id === highlightId);
  if (highlightId && !highlight) throw new Error("\u5173\u8054\u9AD8\u4EAE\u5DF2\u7F3A\u5931");
  const legacy = doc.comments.filter((n3) => !n3.highlightId && same(n3));
  const nearby = doc.highlights.filter(same);
  if (legacy.length && nearby.length && (legacy.length !== 1 || nearby.length !== 1)) {
    throw new Error("\u65E7\u6279\u6CE8\u5173\u8054\u4E0D\u660E\u786E\uFF0C\u5DF2\u505C\u6B62");
  }
  const parent = highlight ?? (legacy.length ? nearby[0] : void 0);
  const records2 = parent ? [parent, ...doc.comments.filter((n3) => n3.highlightId === parent.id || legacy.includes(n3))] : [selected];
  if (!records2.every(same) || records2.some((m3) => !m3.id || [...doc.highlights, ...doc.comments].filter((x3) => x3.id === m3.id).length !== 1)) {
    throw new Error("\u5173\u8054\u8BB0\u5F55\u4E0D\u4E00\u81F4\uFF0C\u5DF2\u505C\u6B62");
  }
  return records2;
}
function planRepair(doc, target, next) {
  const records2 = related(doc, target);
  if (!doc.filePath.toLowerCase().endsWith(".md") || !records2.some((m3) => m3.orphaned) || !next.selectedText.trim()) {
    throw new Error("\u4EC5\u53EF\u91CD\u65B0\u5B9A\u4F4D\u5DF2\u5931\u8054\u7684 Markdown \u6279\u6CE8");
  }
  const before = records2.map(({ id, anchor, orphaned }) => ({ id, anchor, orphaned }));
  const after = records2.map(({ id }) => ({ id, anchor: next, orphaned: false }));
  return { path: doc.filePath, target, before, after };
}
function applyRepair(doc, change) {
  const records2 = related(doc, change.target);
  const state = records2.map(({ id, anchor, orphaned }) => ({ id, anchor, orphaned }));
  if (doc.filePath !== change.path || JSON.stringify(state) !== JSON.stringify(change.before)) {
    throw new Error("\u951A\u70B9\u6216\u5173\u8054\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4");
  }
  const patches = new Map(change.after.map((item) => [item.id, item]));
  const update = (item) => patches.has(item.id) ? { ...item, ...patches.get(item.id) } : item;
  const result = { ...doc, highlights: doc.highlights.map(update), comments: doc.comments.map(update) };
  const next = related(result, change.target);
  if (next.length !== records2.length || next.some((m3) => !patches.has(m3.id))) throw new Error("\u65B0\u4F4D\u7F6E\u5B58\u5728\u5173\u8054\u51B2\u7A81");
  return result;
}

// src/views/anchorRepairView.ts
var AnchorRepairView = class {
  constructor(app, store, refresh) {
    this.app = app;
    this.store = store;
    this.refresh = refresh;
    this.closed = false;
  }
  dispose() {
    this.closed = true;
    this.cancel();
    this.undo?.hide();
  }
  cancel() {
    this.pending?.notice.hide();
    this.pending = void 0;
    this.preview?.close();
    this.preview = void 0;
  }
  start(file, id) {
    this.cancel();
    const message = createFragment();
    message.createSpan({ text: "\u5728\u300C" + file.basename + "\u300D\u7F16\u8F91\u6A21\u5F0F\u4E2D\u9009\u62E9\u65B0\u7684\u6B63\u6587\u4F4D\u7F6E " });
    message.createEl("button", { text: "\u53D6\u6D88" }).onclick = () => this.cancel();
    this.pending = { file, path: file.path, id, notice: new import_obsidian.Notice(message, 0) };
    const leaf = this.app.workspace.getLeavesOfType("markdown").find((l3) => l3.view instanceof import_obsidian.MarkdownView && l3.view.file === file);
    if (leaf) this.app.workspace.setActiveLeaf(leaf, { focus: true });
    else void this.app.workspace.getLeaf("tab").openFile(file);
  }
  available() {
    const view = this.app.workspace.getActiveViewOfType(import_obsidian.MarkdownView);
    return !!this.pending && view?.file === this.pending.file && view.getMode() === "source" && !!view.editor.getSelection().trim();
  }
  async confirmSelection() {
    const pending2 = this.pending;
    const view = this.app.workspace.getActiveViewOfType(import_obsidian.MarkdownView);
    if (!pending2 || !view || !this.available()) return;
    const { editor } = view;
    const { file, path, id } = pending2;
    const source = editor.getValue().replace(/\r\n?/g, "\n");
    const next = createTextAnchor(source, editor.posToOffset(editor.getCursor("from")), editor.posToOffset(editor.getCursor("to")));
    const valid = () => !this.closed && file.path === path && view.file === file && view.editor.getValue().replace(/\r\n?/g, "\n") === source;
    try {
      if (next.selectedText !== editor.getSelection() || editor.listSelections().length !== 1) throw new Error("\u8BF7\u9009\u62E9\u4E00\u6BB5\u8FDE\u7EED\u6B63\u6587");
      const change = planRepair(await this.store.getFreshDocument(file), id, next);
      if (pending2 !== this.pending || !valid()) return;
      this.preview?.close();
      const modal = this.preview = new import_obsidian.Modal(this.app);
      modal.setTitle("\u786E\u8BA4\u91CD\u65B0\u5B9A\u4F4D");
      const content = modal.contentEl;
      content.addClass("yh-repair-preview");
      content.createEl("small", { text: path + " \xB7 " + change.before.map((m3) => m3.id).join(" / ") });
      content.createEl("h4", { text: "\u539F\u6458\u5F55" });
      content.createEl("blockquote", { text: change.before[0].anchor.selectedText });
      content.createEl("h4", { text: "\u65B0\u4F4D\u7F6E" });
      const quote = content.createEl("blockquote");
      quote.createSpan({ text: next.prefix });
      quote.createEl("mark", { text: next.selectedText });
      quote.createSpan({ text: next.suffix });
      const buttons = content.createDiv({ cls: "yh-health-bar" });
      buttons.createEl("button", { text: "\u53D6\u6D88" }).onclick = () => modal.close();
      const save = buttons.createEl("button", { text: "\u786E\u8BA4\u91CD\u65B0\u5B9A\u4F4D", cls: "mod-cta" });
      save.onclick = async () => {
        save.disabled = true;
        try {
          await this.store.repairAnchors(file, change, source, () => valid() && pending2 === this.pending && modal.modalEl.isConnected);
          this.cancel();
          this.undo?.hide();
          const message = createFragment();
          message.createSpan({ text: "\u5DF2\u91CD\u65B0\u5B9A\u4F4D \xB7 " });
          const undo = message.createEl("button", { text: "\u64A4\u9500" });
          const notice = this.undo = new import_obsidian.Notice(message, 15e3);
          undo.onclick = async () => {
            undo.disabled = true;
            try {
              await this.store.repairAnchors(file, { ...change, before: change.after, after: change.before }, source, valid);
              notice.hide();
              await this.refresh(file);
              new import_obsidian.Notice("\u5DF2\u64A4\u9500\u91CD\u65B0\u5B9A\u4F4D");
            } catch (e3) {
              new import_obsidian.Notice(String(e3));
            }
          };
          await this.refresh(file);
        } catch (e3) {
          modal.close();
          new import_obsidian.Notice(String(e3));
        }
      };
      modal.open();
    } catch (e3) {
      new import_obsidian.Notice(String(e3));
    }
  }
};

// src/views/annotationHealth.ts
var import_obsidian2 = require("obsidian");
var AnnotationHealth = class extends import_obsidian2.Modal {
  constructor(app, store) {
    super(app);
    this.store = store;
    this.controller = new AbortController();
  }
  onOpen() {
    this.setTitle("\u6279\u6CE8\u5065\u5EB7\u68C0\u67E5");
    const bar = this.contentEl.createDiv({ cls: "yh-health-bar" });
    const status = bar.createSpan({ text: "\u6B63\u5728\u68C0\u67E5\u7D22\u5F15\u2026", attr: { role: "status" } });
    const stop = bar.createEl("button", { text: "\u505C\u6B62" });
    const list = this.contentEl.createDiv({ cls: "yh-health-results" });
    stop.onclick = () => {
      this.controller.abort();
      stop.disabled = true;
      status.setText("\u68C0\u67E5\u5DF2\u505C\u6B62");
    };
    const loaded = /* @__PURE__ */ new Set();
    this.app.workspace.iterateAllLeaves((leaf) => {
      const state = leaf.getViewState().state;
      if (!leaf.isDeferred && typeof state?.file === "string") loaded.add(state.file);
    });
    void this.scan(loaded, status, list).catch(() => {
      if (!this.controller.signal.aborted) status.setText("\u65E0\u6CD5\u8BFB\u53D6\u6279\u6CE8\u7D22\u5F15\uFF0C\u5DF2\u505C\u6B62\u68C0\u67E5");
    }).finally(() => stop.remove());
  }
  async scan(loaded, status, list) {
    const signal = this.controller.signal;
    const rows = [];
    let count = 0;
    for await (const batch of this.store.inspectAnnotations(signal, loaded)) {
      count = batch.completed;
      status.setText("\u5DF2\u68C0\u67E5 " + count + " / " + batch.total);
      for (const issue of batch.issues) rows.push({ ...issue, path: batch.path });
    }
    if (signal.aborted) return;
    const pending2 = (reason) => reason === "\u6765\u6E90\u6682\u672A\u52A0\u8F7D" || reason === "\u951A\u70B9\u5C1A\u672A\u9A8C\u8BC1";
    rows.sort((a3, b3) => Number(pending2(a3.reason)) - Number(pending2(b3.reason)));
    status.setText("\u5DF2\u68C0\u67E5 " + count + " \u4E2A\u6765\u6E90 \xB7 " + rows.filter((r3) => !pending2(r3.reason)).length + " \u9879\u9700\u6838\u5BF9");
    const more = this.contentEl.createEl("button", { text: "\u663E\u793A\u66F4\u591A" });
    let offset2 = 0;
    const append = () => {
      for (const row of rows.slice(offset2, offset2 + 40)) {
        const item = list.createDiv({ cls: "yh-health-row" });
        const copy = item.createEl("button", { cls: "yh-icon-btn", attr: { "aria-label": "\u590D\u5236\u68C0\u67E5\u7ED3\u679C", title: "\u590D\u5236\u68C0\u67E5\u7ED3\u679C" } });
        (0, import_obsidian2.setIcon)(copy, "copy");
        copy.onclick = () => void navigator.clipboard.writeText([row.path, row.reason, row.id, row.excerpt].filter(Boolean).join("\n")).then(() => new import_obsidian2.Notice("\u5DF2\u590D\u5236\u68C0\u67E5\u7ED3\u679C"), () => new import_obsidian2.Notice("\u590D\u5236\u5931\u8D25"));
        item.createEl("strong", { text: row.reason });
        item.createDiv({ text: row.path });
        item.createEl("small", { text: row.excerpt });
      }
      offset2 += 40;
      if (offset2 >= rows.length) more.remove();
    };
    more.onclick = append;
    append();
  }
  onClose() {
    this.controller.abort();
    this.contentEl.empty();
  }
};

// src/editor/highlightExtension.ts
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");
var import_obsidian3 = require("obsidian");

// src/editor/highlightColors.ts
var HIGHLIGHT_BACKGROUND = {
  yellow: "rgba(245, 197, 24, 0.42)",
  orange: "rgba(255, 140, 0, 0.36)",
  pink: "rgba(255, 105, 180, 0.32)",
  green: "rgba(82, 196, 26, 0.30)",
  blue: "rgba(22, 119, 255, 0.28)",
  purple: "rgba(114, 46, 209, 0.30)"
};
function highlightBackground(color) {
  return HIGHLIGHT_BACKGROUND[color] ?? HIGHLIGHT_BACKGROUND.yellow;
}

// src/editor/highlightExtension.ts
function createHighlightExtension(options) {
  return import_view.ViewPlugin.fromClass(
    class HighlightPlugin {
      constructor(view) {
        this.view = view;
        this.version = -1;
        this.path = this.filePath();
        this.decorations = this.buildDecorations();
        this.version = options.getVersion(this.path ?? "");
        this.captureSelection();
      }
      update(update) {
        const path = this.filePath();
        const nextVersion = options.getVersion(path ?? "");
        if (this.path !== path || this.version !== nextVersion) {
          this.path = path;
          this.version = nextVersion;
          this.decorations = this.buildDecorations();
        } else if (update.docChanged) {
          this.decorations = this.decorations.map(update.changes);
        }
        if (update.selectionSet) {
          this.captureSelection();
        }
      }
      buildDecorations() {
        const filePath = this.filePath();
        if (!filePath) {
          return import_view.Decoration.none;
        }
        const document2 = options.getDocument(filePath);
        if (!document2) {
          return import_view.Decoration.none;
        }
        const builder = new import_state.RangeSetBuilder();
        const docLength = this.view.state.doc.length;
        const marks = [
          ...document2.highlights.map((highlight) => ({
            id: highlight.id,
            color: highlight.color,
            anchor: highlight.anchor,
            orphaned: highlight.orphaned
          })),
          ...document2.comments.map((comment) => ({
            id: comment.id,
            color: comment.color,
            anchor: comment.anchor,
            orphaned: comment.orphaned
          }))
        ].sort((a3, b3) => a3.anchor.startOffset - b3.anchor.startOffset);
        for (const mark of marks) {
          if (mark.orphaned) {
            continue;
          }
          const from = Math.max(0, Math.min(mark.anchor.startOffset, docLength));
          const to = Math.max(from, Math.min(mark.anchor.endOffset, docLength));
          if (from === to) {
            continue;
          }
          builder.add(
            from,
            to,
            import_view.Decoration.mark({
              class: `yh-highlight yh-highlight--${mark.color}`,
              attributes: {
                "data-yh-color": mark.color,
                "data-yh-id": mark.id,
                style: `background-color: ${highlightBackground(mark.color)} !important;`
              }
            })
          );
        }
        return builder.finish();
      }
      captureSelection() {
        const filePath = this.filePath();
        if (!filePath) {
          return;
        }
        const selection = this.view.state.selection.main;
        if (selection.empty) {
          return;
        }
        options.rememberSelection(
          filePath,
          selection.from,
          selection.to,
          this.view.state.sliceDoc(selection.from, selection.to)
        );
      }
      filePath() {
        return this.view.state.field(import_obsidian3.editorInfoField).file?.path ?? null;
      }
    },
    {
      decorations: (plugin) => plugin.decorations
    }
  );
}

// src/editor/readingViewHighlight.ts
var import_obsidian4 = require("obsidian");
var MARK_SELECTOR = ".yh-reading-highlight, mark.yh-highlight";
var MOBILE_RENDER_DELAYS = [0, 80, 220, 520, 900];
var DESKTOP_RENDER_DELAYS = [0, 40, 160];
var projections = /* @__PURE__ */ new Set();
function installReadingViewHighlights(options) {
  const component = new import_obsidian4.MarkdownRenderChild(options.root);
  let frame = null;
  let disposed = false;
  let dirty = true;
  const render = () => {
    if (disposed || !dirty) {
      return;
    }
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }
    frame = requestAnimationFrame(() => {
      frame = null;
      if (disposed || !dirty) return;
      dirty = false;
      refreshReadingViewHighlights(options.root, options.getMarks?.() ?? options.marks);
    });
  };
  const delays = import_obsidian4.Platform.isMobile ? MOBILE_RENDER_DELAYS : DESKTOP_RENDER_DELAYS;
  for (const delay of delays) {
    const timer = window.setTimeout(render, delay);
    component.register(() => window.clearTimeout(timer));
  }
  const observer = new MutationObserver((mutations) => {
    if (!mutations.length) return;
    dirty = true;
    render();
  });
  const projection = {
    root: options.root,
    pause: () => observer.disconnect(),
    resume: () => {
      if (disposed) return;
      dirty = false;
      observer.observe(options.root, { childList: true, subtree: true, characterData: true });
    }
  };
  projection.resume();
  dirty = true;
  projections.add(projection);
  component.register(() => {
    disposed = true;
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }
    observer.disconnect();
    projections.delete(projection);
  });
  options.context.addChild(component);
}
function refreshReadingViewHighlights(root, marks) {
  const callouts = calloutRoots(root);
  const roots = [root, ...callouts];
  const paused = [...projections].filter((item) => roots.some((target) => target.contains(item.root) || item.root.contains(target)));
  for (const item of paused) item.pause();
  try {
    unwrapReadingHighlights(root);
    const budget = matchBudget();
    const rendered = renderReadingHighlights(root, marks, budget);
    for (const callout of callouts) {
      const remaining = marks.filter((mark) => !rendered.has(mark.id));
      if (remaining.length) for (const id of renderReadingHighlights(callout, remaining, budget)) rendered.add(id);
    }
  } finally {
    for (const item of paused) item.resume();
  }
}
function renderReadingHighlights(root, marks, budget) {
  const liveMarks = marks.filter((mark) => !mark.orphaned && mark.anchor.selectedText.trim()).sort((left, right) => right.anchor.selectedText.length - left.anchor.selectedText.length);
  const rendered = new Set(Array.from(root.querySelectorAll(MARK_SELECTOR)).map((element) => element.dataset.yhId));
  if (!liveMarks.length) return rendered;
  const snapshot = collectText(root);
  const normalized = { value: void 0 };
  const planned = [];
  for (const mark of liveMarks) {
    if (rendered.has(mark.id)) {
      continue;
    }
    const range = locateRenderedRange(snapshot.text, mark.anchor, normalized, budget);
    if (range && !planned.some((item) => item.range.start < range.end && item.range.end > range.start)) {
      planned.push({ range, mark });
    }
  }
  for (const { range, mark } of planned.sort((a3, b3) => b3.range.start - a3.range.start)) {
    wrapRange(snapshot.segments, range, mark.color, mark.id);
    rendered.add(mark.id);
  }
  return rendered;
}
function calloutRoots(root) {
  const roots = /* @__PURE__ */ new Set();
  if (root.matches(".callout")) {
    roots.add(root);
  }
  const parentCallout = root.closest(".callout");
  if (parentCallout) {
    roots.add(parentCallout);
  }
  for (const callout of Array.from(root.querySelectorAll(".callout"))) {
    roots.add(callout);
  }
  return Array.from(roots);
}
function unwrapReadingHighlights(root) {
  const parents = /* @__PURE__ */ new Set();
  for (const mark of Array.from(root.querySelectorAll(MARK_SELECTOR))) {
    const parent = mark.parentNode;
    if (!parent) {
      continue;
    }
    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
    parents.add(parent);
  }
  for (const parent of parents) parent.normalize();
}
function locateRenderedRange(renderedText, anchor, normalized, budget) {
  if (!renderedText) return null;
  const { startOffset: start, endOffset: end } = anchor;
  if (renderedText.slice(start, end) === anchor.selectedText) return { start, end };
  const exact = bestQuote(renderedText, anchor, budget);
  if (exact !== false) return exact ? { start: exact.startOffset, end: exact.endOffset } : null;
  normalized.value ?? (normalized.value = normalizeWithMap(renderedText));
  const clean = normalized.value;
  const found = bestQuote(clean.text, {
    ...anchor,
    selectedText: normalizeWithMap(anchor.selectedText).text,
    prefix: normalizeWithMap(anchor.prefix).text,
    suffix: normalizeWithMap(anchor.suffix).text
  }, budget);
  if (found !== false) return found ? { start: clean.map[found.startOffset], end: clean.map[found.endOffset - 1] + 1 } : null;
  const fuzzy = findBestFuzzyMatch(renderedText, anchor.selectedText, anchor.startOffset, budget);
  return fuzzy ? { start: fuzzy.startOffset, end: fuzzy.endOffset } : null;
}
function normalizeWithMap(value) {
  let text2 = "";
  const map = [];
  let pendingSpace = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (/\s/.test(char)) {
      pendingSpace = text2.length > 0;
      continue;
    }
    if (pendingSpace) {
      text2 += " ";
      map.push(index);
      pendingSpace = false;
    }
    text2 += char.toLowerCase();
    map.push(index);
  }
  return { text: text2.trim(), map };
}
function collectText(root) {
  const segments = [];
  let text2 = "";
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node2) {
      const parent = node2.parentElement;
      if (!parent) {
        return NodeFilter.FILTER_REJECT;
      }
      const tag = parent.tagName.toLowerCase();
      if (["script", "style"].includes(tag)) {
        return NodeFilter.FILTER_REJECT;
      }
      if (parent.closest(`${MARK_SELECTOR}, mark.yh-highlight, pre, textarea, input`)) {
        return NodeFilter.FILTER_REJECT;
      }
      if (!node2.textContent) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  let node = walker.nextNode();
  while (node) {
    const start = text2.length;
    text2 += node.textContent ?? "";
    segments.push({ node, start, end: text2.length });
    node = walker.nextNode();
  }
  return { text: text2, segments };
}
function wrapRange(segments, range, color, id) {
  const touched = segments.filter((segment) => segment.end > range.start && segment.start < range.end);
  if (!touched.length) {
    return false;
  }
  for (const segment of touched) {
    const localStart = Math.max(0, range.start - segment.start);
    const localEnd = Math.min(segment.node.length, range.end - segment.start);
    if (localStart >= localEnd || !segment.node.parentNode) {
      continue;
    }
    const selected = splitTextRange(segment.node, localStart, localEnd);
    const mark = selected.ownerDocument.createElement("mark");
    mark.className = `yh-reading-highlight yh-highlight yh-highlight--${color}`;
    mark.dataset.yhColor = color;
    mark.dataset.yhId = id;
    mark.style.setProperty("background-color", highlightBackground(color), "important");
    mark.tabIndex = 0;
    selected.parentNode?.insertBefore(mark, selected);
    mark.appendChild(selected);
  }
  return true;
}
function splitTextRange(node, start, end) {
  let selected = node;
  if (start > 0) {
    selected = selected.splitText(start);
  }
  const selectedLength = end - start;
  if (selectedLength < selected.length) {
    selected.splitText(selectedLength);
  }
  return selected;
}

// src/editor/selectionToolbar.ts
var import_obsidian5 = require("obsidian");

// src/tags/tagDomain.ts
var MAX_ENABLED_ANNOTATION_TAGS = 5;
var MAX_ANNOTATION_TAG_NAME_LENGTH = 20;
var TAG_ICON_OPTIONS = [
  { id: "lightbulb", label: "\u706F\u6CE1" },
  { id: "circle-help", label: "\u95EE\u53F7" },
  { id: "bell", label: "\u94C3\u94DB" },
  { id: "bookmark", label: "\u4E66\u7B7E" },
  { id: "star", label: "\u661F\u6807" },
  { id: "flag", label: "\u65D7\u5E1C" },
  { id: "heart", label: "\u5FC3\u5F62" }
];
var DEFAULT_ANNOTATION_TAGS = [
  { id: "insight", name: "\u6D1E\u89C1", icon: "lightbulb", enabled: true, builtIn: true },
  { id: "question", name: "\u7591\u95EE", icon: "circle-help", enabled: true, builtIn: true },
  { id: "reminder", name: "\u63D0\u9192", icon: "bell", enabled: true, builtIn: true }
];
var LEGACY_TITLE_TO_TAG_ID = {
  insight: "insight",
  question: "question",
  reminder: "reminder"
};
var LEGACY_TITLE_BY_TAG_ID = {
  insight: "Insight",
  question: "Question",
  reminder: "Reminder"
};
function cloneDefaultAnnotationTags() {
  return DEFAULT_ANNOTATION_TAGS.map((tag) => ({ ...tag }));
}
function normalizeTagName(name) {
  return name.normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase();
}
function normalizeTagLabel(name) {
  return name.normalize("NFKC").trim().replace(/\s+/gu, " ");
}
function isKnownTagIcon(icon) {
  return TAG_ICON_OPTIONS.some((option) => option.id === icon);
}
function enabledAnnotationTags(tags) {
  return tags.filter((tag) => tag.enabled);
}
function validateAnnotationTags(tags) {
  if (!tags.length) {
    return "\u8BF7\u81F3\u5C11\u4FDD\u7559\u4E00\u4E2A\u6807\u7B7E\u3002";
  }
  const enabledCount = enabledAnnotationTags(tags).length;
  if (enabledCount === 0) {
    return "\u8BF7\u81F3\u5C11\u542F\u7528\u4E00\u4E2A\u6807\u7B7E\u3002";
  }
  if (enabledCount > MAX_ENABLED_ANNOTATION_TAGS) {
    return `\u6700\u591A\u53EA\u80FD\u542F\u7528 ${MAX_ENABLED_ANNOTATION_TAGS} \u4E2A\u6807\u7B7E\u3002`;
  }
  const seenIds = /* @__PURE__ */ new Set();
  const seenNames = /* @__PURE__ */ new Set();
  for (const tag of tags) {
    if (!tag.id.trim()) {
      return "\u6807\u7B7E ID \u65E0\u6548\u3002";
    }
    if (seenIds.has(tag.id)) {
      return "\u6807\u7B7E ID \u91CD\u590D\u3002";
    }
    seenIds.add(tag.id);
    const label = normalizeTagLabel(tag.name);
    if (!label) {
      return "\u6807\u7B7E\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\u3002";
    }
    if (Array.from(label).length > MAX_ANNOTATION_TAG_NAME_LENGTH) {
      return `\u6807\u7B7E\u540D\u79F0\u4E0D\u80FD\u8D85\u8FC7 ${MAX_ANNOTATION_TAG_NAME_LENGTH} \u4E2A\u5B57\u7B26\u3002`;
    }
    const nameKey = normalizeTagName(label);
    if (seenNames.has(nameKey)) {
      return "\u6807\u7B7E\u540D\u79F0\u5DF2\u5B58\u5728\u3002";
    }
    seenNames.add(nameKey);
    if (!isKnownTagIcon(tag.icon)) {
      return "\u6807\u7B7E\u56FE\u6807\u65E0\u6548\u3002";
    }
  }
  return null;
}
function normalizeAnnotationTags(value) {
  if (!Array.isArray(value)) {
    return cloneDefaultAnnotationTags();
  }
  const tags = [];
  for (const candidate of value) {
    if (!candidate || typeof candidate !== "object") {
      continue;
    }
    const raw = candidate;
    if (typeof raw.id !== "string" || typeof raw.name !== "string") {
      continue;
    }
    const name = normalizeTagLabel(raw.name);
    const tag = {
      id: raw.id.trim(),
      name,
      icon: typeof raw.icon === "string" && isKnownTagIcon(raw.icon) ? raw.icon : "bookmark",
      enabled: raw.enabled !== false,
      builtIn: raw.builtIn === true || DEFAULT_ANNOTATION_TAGS.some((defaultTag) => defaultTag.id === raw.id)
    };
    if (tag.id && name) {
      tags.push(tag);
    }
  }
  return validateAnnotationTags(tags) ? cloneDefaultAnnotationTags() : tags;
}
function createCustomAnnotationTag(id) {
  return {
    id,
    name: "\u65B0\u6807\u7B7E",
    icon: "bookmark",
    enabled: true
  };
}
function resolveAnnotationTag(tags, reference) {
  const tagId = reference.tagId || legacyTagId(reference.title) || legacyTagId(reference.noteType);
  if (tagId) {
    const configured = tags.find((tag) => tag.id === tagId);
    if (configured) {
      return {
        id: configured.id,
        name: configured.name,
        icon: configured.icon,
        enabled: configured.enabled,
        unavailable: !configured.enabled
      };
    }
    if (reference.tagLabelSnapshot) {
      return {
        id: tagId,
        name: reference.tagLabelSnapshot,
        icon: "bookmark",
        enabled: false,
        unavailable: true
      };
    }
  }
  const legacyLabel = reference.title || reference.noteType;
  if (legacyLabel) {
    return {
      id: `legacy:${normalizeTagName(legacyLabel) || "unknown"}`,
      name: legacyLabel,
      icon: "bookmark",
      enabled: false,
      unavailable: true
    };
  }
  return null;
}
function legacyTitleForTag(tagId) {
  return LEGACY_TITLE_BY_TAG_ID[tagId];
}
function legacyNoteTypeForTag(tagId) {
  return tagId === "insight" || tagId === "question" || tagId === "reminder" ? tagId : void 0;
}
function legacyTagId(value) {
  if (!value) {
    return void 0;
  }
  return LEGACY_TITLE_TO_TAG_ID[normalizeTagName(value)];
}

// src/storage/types.ts
var ANNOTATION_COLORS = [
  "yellow",
  "green",
  "blue",
  "pink",
  "orange",
  "purple"
];
var COLOR_LABELS = {
  yellow: "\u9EC4\u8272",
  green: "\u7EFF\u8272",
  blue: "\u84DD\u8272",
  pink: "\u7C89\u8272",
  orange: "\u6A59\u8272",
  purple: "\u7D2B\u8272"
};
var DEFAULT_EPUB_READING_PROFILE = {
  fontFamily: "publisher",
  customFontEnabled: false,
  customFontFamily: "",
  einkMode: false,
  fontSize: 16,
  lineHeight: 1.7,
  contentWidth: 760,
  textAlign: "start",
  flow: "scrolled",
  theme: "obsidian"
};
function clampNumber(value, fallback, min, max, step) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  const clamped = Math.min(max, Math.max(min, value));
  if (!step) {
    return clamped;
  }
  const rounded = Math.round(clamped / step) * step;
  const precision = Math.max(0, (String(step).split(".")[1] ?? "").length);
  return Number(rounded.toFixed(precision));
}
function createEpubReadingProfileFromLegacy(settings) {
  return {
    ...DEFAULT_EPUB_READING_PROFILE,
    fontSize: clampNumber(settings.epubFontSize, DEFAULT_EPUB_READING_PROFILE.fontSize, 12, 28, 1),
    flow: settings.epubDefaultFlow === "paginated" || settings.epubDefaultFlow === "scrolled" ? settings.epubDefaultFlow : DEFAULT_EPUB_READING_PROFILE.flow,
    theme: isEpubReadingTheme(settings.epubReadingTheme) ? settings.epubReadingTheme : DEFAULT_EPUB_READING_PROFILE.theme
  };
}
function normalizeEpubReadingProfile(raw, fallback = DEFAULT_EPUB_READING_PROFILE) {
  const value = raw && typeof raw === "object" ? raw : {};
  const customFontFamily = normalizeCustomEpubFontFamily(
    value.customFontFamily === void 0 ? fallback.customFontFamily : value.customFontFamily
  );
  const customFontEnabled = value.customFontEnabled === void 0 ? fallback.customFontEnabled === true : value.customFontEnabled === true;
  return {
    fontFamily: isEpubFontFamily(value.fontFamily) ? value.fontFamily : fallback.fontFamily,
    customFontEnabled: customFontEnabled && customFontFamily.length > 0,
    customFontFamily,
    einkMode: value.einkMode === void 0 ? fallback.einkMode === true : value.einkMode === true,
    fontSize: clampNumber(value.fontSize, fallback.fontSize, 12, 28, 1),
    lineHeight: clampNumber(value.lineHeight, fallback.lineHeight, 1.4, 2.2, 0.1),
    contentWidth: clampNumber(value.contentWidth, fallback.contentWidth, 520, 1e3, 10),
    textAlign: value.textAlign === "justify" ? "justify" : value.textAlign === "start" ? "start" : fallback.textAlign,
    flow: value.flow === "paginated" || value.flow === "scrolled" ? value.flow : fallback.flow,
    theme: isEpubReadingTheme(value.theme) ? value.theme : fallback.theme
  };
}
function normalizeCustomEpubFontFamily(value) {
  if (typeof value !== "string") {
    return "";
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 128 || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return "";
  }
  if (/[{},;,:/\\]/.test(trimmed) || trimmed.includes(",")) {
    return "";
  }
  return trimmed;
}
function isEpubFontFamily(value) {
  return value === "publisher" || value === "serif" || value === "sans" || value === "kaiti";
}
function isEpubReadingTheme(value) {
  return value === "obsidian" || value === "white" || value === "warm" || value === "green" || value === "sepia" || value === "dark";
}
var DEFAULT_SETTINGS = {
  defaultHighlightColor: "yellow",
  defaultAuthor: "\u8BFB\u8005",
  migrateOnRename: true,
  annotationTags: cloneDefaultAnnotationTags(),
  // EPUB
  epubDefaultFlow: "scrolled",
  epubFontSize: 16,
  epubReadingTheme: "obsidian",
  epubHighlightStyle: "fill",
  epubReadingProfile: DEFAULT_EPUB_READING_PROFILE,
  // PDF 增强
  pdfProgressTracking: true,
  readingNoteFolder: "\u58A8\u5149\u9605\u8BFB\u7B14\u8BB0",
  exportFolder: ""
};
var EMPTY_INDEX = {
  version: 1,
  files: {}
};
var EPUB_READING_THEMES = [
  { id: "obsidian", label: "\u8DDF\u968F Obsidian", background: "", text: "", swatch: "linear-gradient(135deg, #ffffff 50%, #1e1e1e 50%)" },
  { id: "white", label: "\u9ED8\u8BA4\u767D", background: "#FFFFFF", text: "#333333", swatch: "#FFFFFF" },
  { id: "warm", label: "\u6696\u5149", background: "#FAF9DE", text: "#333333", swatch: "#FAF9DE" },
  { id: "green", label: "\u62A4\u773C\u7EFF", background: "#E3EDCD", text: "#333333", swatch: "#E3EDCD" },
  { id: "sepia", label: "\u7F8A\u76AE\u7EB8", background: "#F4ECD8", text: "#5C4B37", swatch: "#F4ECD8" },
  { id: "dark", label: "\u591C\u95F4", background: "#1C1C1E", text: "#A8A8A8", swatch: "#1C1C1E" }
];
var EPUB_HIGHLIGHT_STYLES = [
  { id: "fill", label: "\u586B\u5145" },
  { id: "underline", label: "\u4E0B\u5212\u7EBF" },
  { id: "wavy", label: "\u6CE2\u6D6A\u7EBF" }
];
var EPUB_COLOR_MAP = {
  yellow: "rgba(245, 197, 24, 0.38)",
  green: "rgba(82, 196, 26, 0.38)",
  blue: "rgba(22, 119, 255, 0.38)",
  pink: "rgba(255, 105, 180, 0.38)",
  orange: "rgba(255, 140, 0, 0.38)",
  purple: "rgba(114, 46, 209, 0.38)"
};
var SUPPORTED_BOOK_EXTENSIONS = ["epub", "mobi", "azw3", "fb2", "fbz", "cbz", "txt"];

// src/editor/selectionToolbar.ts
function dockSelection(menu, bounds) {
  const win = menu.ownerDocument.defaultView;
  if (!win?.matchMedia?.("(pointer: coarse)").matches) return () => {
  };
  const viewport = win.visualViewport;
  const place = () => {
    const top = viewport?.offsetTop ?? 0;
    const bottom = top + (viewport?.height ?? win.innerHeight);
    const rect = bounds();
    const above = rect.top - top;
    const below = bottom - rect.bottom;
    menu.style.setProperty("--yh-vtop", top + "px");
    menu.style.setProperty("--yh-vbottom", Math.max(0, win.innerHeight - bottom) + "px");
    menu.style.setProperty("--yh-vheight", (bottom - top) * 0.48 + "px");
    menu.classList.toggle("yh-dock-top", below < menu.offsetHeight + 36 && above > below);
  };
  place();
  viewport?.addEventListener("resize", place);
  viewport?.addEventListener("scroll", place);
  win.addEventListener("resize", place);
  return () => {
    viewport?.removeEventListener("resize", place);
    viewport?.removeEventListener("scroll", place);
    win.removeEventListener("resize", place);
  };
}
var SelectionToolbar = class {
  constructor(options) {
    this.options = options;
    this.visible = false;
    this.pdf = false;
    this.update = () => this.showForSelection();
    this.onPress = (event) => {
      if (this.element.contains(event.target)) {
        if (this.pdf) event.preventDefault();
      } else {
        this.hide();
      }
    };
    this.element = document.body.createDiv({ cls: "yh-toolbar yh-selection-toolbar" });
    this.render();
    this.hide();
    this.element.ownerDocument.addEventListener("selectionchange", this.update);
    this.element.ownerDocument.addEventListener("mouseup", this.update);
    this.element.ownerDocument.addEventListener("mousedown", this.onPress);
  }
  destroy() {
    this.undock?.();
    this.element.ownerDocument.removeEventListener("selectionchange", this.update);
    this.element.ownerDocument.removeEventListener("mouseup", this.update);
    this.element.ownerDocument.removeEventListener("mousedown", this.onPress);
    this.element.remove();
  }
  showForSelection() {
    const selection = this.element.ownerDocument.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      this.hide();
      return;
    }
    const text2 = selection.toString().trim();
    const range = selection.getRangeAt(0);
    if (!text2 || !isSelectionInsideAnnotatableContent(range)) {
      this.hide();
      return;
    }
    this.pdf = !!range.startContainer.parentElement?.closest(".pdf-container, .pdf-embed, .pdf-viewer, .workspace-leaf-content[data-type='pdf']");
    this.repairButton?.toggleClass("yh-repair-hidden", !this.options.repair?.available());
    const rect = range.getBoundingClientRect();
    const half = this.element.offsetWidth / 2 + 8;
    this.element.style.left = `${Math.max(half, Math.min(window.innerWidth - half, rect.left + rect.width / 2))}px`;
    this.element.style.top = `${Math.max(8, rect.top - 46)}px`;
    this.element.toggleClass("is-visible", true);
    this.undock?.();
    this.undock = dockSelection(this.element, () => range.getBoundingClientRect());
    this.visible = true;
  }
  hide() {
    this.element.toggleClass("is-visible", false);
    this.undock?.();
    this.undock = void 0;
    this.visible = false;
  }
  isVisible() {
    return this.visible;
  }
  render() {
    for (const color of ANNOTATION_COLORS) {
      const button = this.element.createEl("button", {
        cls: `yh-toolbar-color yh-toolbar-color--${color}`,
        attr: {
          type: "button",
          "aria-label": `\u9AD8\u4EAE ${COLOR_LABELS[color]}`,
          title: `\u9AD8\u4EAE ${COLOR_LABELS[color]}`,
          "data-yh-color": color
        }
      });
      button.addEventListener("click", () => {
        if (this.visible) this.options.onHighlight(color, this.pdf);
      });
    }
    this.element.createDiv({ cls: "yh-toolbar-sep" });
    if (this.options.repair) {
      const button = this.repairButton = this.iconButton("\u7528\u9009\u533A\u91CD\u65B0\u5B9A\u4F4D\u5931\u8054\u6279\u6CE8", "locate");
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.onclick = () => {
        void this.options.repair?.confirmSelection();
        this.hide();
      };
    }
    const commentButton = this.iconButton("\u6DFB\u52A0\u6279\u6CE8", "message-square");
    commentButton.addEventListener("click", () => {
      if (this.visible) this.options.onComment(this.pdf);
    });
    const copyButton = this.iconButton("\u590D\u5236", "copy");
    copyButton.addEventListener("click", () => this.options.onCopy());
    const sidebarButton = this.iconButton("\u6253\u5F00\u603B\u89C8", "list");
    sidebarButton.addEventListener("click", () => this.options.onOpenSidebar());
  }
  iconButton(label, icon) {
    const button = this.element.createEl("button", {
      cls: "yh-toolbar-action",
      attr: {
        type: "button",
        "aria-label": label,
        title: label
      }
    });
    (0, import_obsidian5.setIcon)(button, icon);
    return button;
  }
};
function isSelectionInsideAnnotatableContent(range) {
  const container = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
  if (!container) {
    return false;
  }
  if (container.closest(".view-header, .workspace-tab-header, .sidebar, .modal-container, input, textarea")) {
    return false;
  }
  return Boolean(
    container.closest(
      ".cm-content, .markdown-preview-view, .pdf-container, .pdf-viewer, .pdf-embed, .workspace-leaf-content[data-type='pdf']"
    )
  );
}

// src/storage/annotationRelations.ts
function conflictingIds(doc) {
  const seen = /* @__PURE__ */ new Set(), conflicts = /* @__PURE__ */ new Set();
  for (const list of [doc.highlights, doc.comments, doc.pdfHighlights, doc.pdfComments, doc.epubHighlights, doc.epubComments]) {
    for (const { id } of list ?? []) {
      if (seen.has(id)) conflicts.add(id);
      seen.add(id);
    }
  }
  return conflicts;
}
function location({ anchor: a3, orphaned }) {
  if (orphaned || !a3.selectedText.trim()) return null;
  if ("startOffset" in a3) return !a3.pending && a3.startOffset >= 0 && a3.endOffset > a3.startOffset ? JSON.stringify([a3.startOffset, a3.endOffset]) : null;
  if ("cfiRange" in a3) return /^epubcfi\(\/\d+[^)]*\)$/.test(a3.cfiRange) ? a3.cfiRange : null;
  if (!(a3.pageNumber > 0)) return null;
  if (a3.textRange) {
    const { beginIndex, beginOffset, endIndex, endOffset } = a3.textRange;
    return endIndex > beginIndex || endIndex === beginIndex && endOffset > beginOffset ? JSON.stringify([a3.pageNumber, beginIndex, beginOffset, endIndex, endOffset]) : null;
  }
  return a3.rects?.length && a3.rects.every((r3) => r3.width > 0 && r3.height > 0) ? JSON.stringify([a3.pageNumber, a3.rects.map((r3) => [r3.pageNumber, r3.left, r3.top, r3.width, r3.height])]) : null;
}
function unique(items) {
  const map = /* @__PURE__ */ new Map();
  for (const item of items) {
    const key = location(item);
    if (key) map.set(key, map.has(key) ? null : item);
  }
  return map;
}
function associate(highlights, comments, conflicts) {
  const primary = /* @__PURE__ */ new Map();
  const attached = /* @__PURE__ */ new Set();
  const parents = new Map(highlights.map((h3) => [h3.id, h3]));
  const legacy = [];
  for (const c2 of comments) {
    const id = c2.highlightId;
    if (!id) {
      legacy.push(c2);
      continue;
    }
    if (!parents.has(id) || conflicts.has(id) || conflicts.has(c2.id)) continue;
    attached.add(c2);
    const first = primary.get(id);
    if (!first || c2.createdAt < first.createdAt || c2.createdAt === first.createdAt && c2.id < first.id) primary.set(id, c2);
  }
  if (legacy.length && highlights.length) {
    const positions = unique(highlights);
    for (const [key, c2] of unique(legacy)) {
      const h3 = positions.get(key);
      if (!h3 || !c2 || primary.has(h3.id) || conflicts.has(h3.id) || conflicts.has(c2.id) || h3.anchor.selectedText !== c2.anchor.selectedText) continue;
      primary.set(h3.id, c2);
      attached.add(c2);
    }
  }
  const used = new Set(primary.values());
  return { primary, attached, remaining: comments.filter((c2) => !used.has(c2)) };
}

// src/pdf/pdfAnnotationLayer.ts
var import_obsidian7 = require("obsidian");

// src/pdf/pdfViewerAdapter.ts
var import_obsidian6 = require("obsidian");
var PDF_PAGE_SELECTOR = ".pdf-page, .page[data-page-number], .page";
var PDF_VIEWER_SELECTOR = ".pdf-container, .pdf-viewer, .pdf-embed, .workspace-leaf-content[data-type='pdf']";
function loadedPdfPage(child, number) {
  const viewer = child.pdfViewer?.pdfViewer;
  if (!viewer) return void 0;
  return viewer._pages?.[number - 1]?.div ?? child.getPage?.(number)?.div;
}
var PdfViewerAdapter = class {
  constructor(app, component) {
    this.app = app;
    this.component = component;
  }
  getContext() {
    const file = this.app.workspace.getActiveFile();
    if (!(file instanceof import_obsidian6.TFile) || file.extension.toLowerCase() !== "pdf") {
      return null;
    }
    const activeView = this.app.workspace.activeLeaf?.view;
    const viewRoot = activeView?.containerEl ?? document.querySelector(".workspace-leaf.mod-active");
    if (!viewRoot) {
      return null;
    }
    const viewerEl = viewRoot.matches(PDF_VIEWER_SELECTOR) ? viewRoot : viewRoot.querySelector(PDF_VIEWER_SELECTOR);
    if (!viewerEl) {
      return null;
    }
    const child = activeView?.viewer?.child ?? null;
    const obsidianViewer = child?.pdfViewer ?? this.getGlobalObsidianViewer();
    const pdfViewer = obsidianViewer?.pdfViewer ?? this.getGlobalPdfViewer();
    const eventBus = obsidianViewer?.eventBus ?? pdfViewer?.eventBus ?? null;
    return {
      file,
      viewRoot,
      viewerEl,
      child,
      obsidianViewer: obsidianViewer ?? null,
      pdfViewer: pdfViewer ?? null,
      eventBus
    };
  }
  getLeafDocument() {
    return this.app.workspace.activeLeaf?.view.containerEl.ownerDocument ?? null;
  }
  // Navigation may fall back to the global viewer; a write must never do so.
  getSelectionContext() {
    const leaf = this.app.workspace.activeLeaf;
    const view = leaf?.view;
    const file = this.app.workspace.getActiveFile();
    const child = view?.viewer?.child;
    const root = view?.containerEl;
    if (!leaf || leaf.view.getViewType() !== "pdf" || !(file instanceof import_obsidian6.TFile) || file.extension.toLowerCase() !== "pdf" || view?.file !== file || child?.file !== file || !root?.isConnected || this.app.vault.getAbstractFileByPath(file.path) !== file) return null;
    const viewer = child.pdfViewer?.dom?.viewerEl ?? root.querySelector(".pdfViewer");
    const doc = root.ownerDocument;
    if (!viewer || !root.contains(viewer) || !doc.defaultView || doc.defaultView.closed || viewer.closest(".pdf-embed, .internal-embed") || viewer.closest(".workspace-leaf-content") !== root) return null;
    return { file, leaf, child, viewer, doc, pdf: child.pdfViewer?.pdfDocument };
  }
  isPdfActive() {
    return this.getContext() !== null;
  }
  getActiveFile() {
    return this.getContext()?.file ?? null;
  }
  getProgressState() {
    const context = this.getContext();
    const child = context?.child;
    const pdf = child?.pdfViewer?.pdfViewer;
    const view = this.app.workspace.activeLeaf?.view;
    if (!context || !child || !pdf || view?.file !== context.file || child.file !== context.file || !context.viewerEl.isConnected || !context.viewRoot.contains(context.viewerEl)) return null;
    const total = this.validPage(pdf.pagesCount) ?? this.validPage(child.pdfViewer?.pdfDocument?.numPages);
    const page2 = this.validPage(pdf._location?.pageNumber) ?? this.validPage(pdf.currentPageNumber);
    if (!total || !page2 || page2 > total) return null;
    return { file: context.file, viewer: context.viewerEl, pdf, page: page2, total };
  }
  getViewState() {
    const context = this.getContext();
    if (!context) {
      return null;
    }
    const pdfViewer = context.pdfViewer;
    const location2 = pdfViewer?._location;
    const page2 = this.validPage(location2?.pageNumber) ?? this.validPage(pdfViewer?.currentPageNumber) ?? this.validPage(this.getGlobalPdfViewerAppPage()) ?? this.validPage(this.readActivePageInput()) ?? this.validPage(this.computePageFromViewport(context)) ?? 0;
    const totalPages = this.validPage(pdfViewer?.pagesCount) ?? this.pages(context).length;
    return {
      page: page2,
      left: location2?.left,
      top: location2?.top,
      zoom: typeof pdfViewer?.currentScale === "number" ? pdfViewer.currentScale : void 0,
      totalPages
    };
  }
  getCurrentPageNumber() {
    return this.getViewState()?.page ?? 0;
  }
  getTotalPages() {
    return this.getViewState()?.totalPages ?? 0;
  }
  pages(context = this.getContext()) {
    if (!context) {
      return [];
    }
    const viewerPages = context.pdfViewer?._pages?.map((page2) => page2.div).filter((page2) => page2 instanceof HTMLElement);
    if (viewerPages?.length) {
      return viewerPages;
    }
    return Array.from(context.viewerEl.querySelectorAll(PDF_PAGE_SELECTOR));
  }
  pageElement(pageNumber, context = this.getContext()) {
    if (!context || pageNumber < 1) {
      return null;
    }
    const childPage = context.child && loadedPdfPage(context.child, pageNumber);
    if (childPage instanceof HTMLElement) {
      return childPage;
    }
    return this.pages(context).find((page2) => this.pageNumber(page2, context) === pageNumber) ?? null;
  }
  pageNumber(page2, context = this.getContext()) {
    const attr = page2.dataset.pageNumber ?? page2.getAttr("data-page-number");
    const parsed = attr ? Number.parseInt(attr, 10) : NaN;
    if (Number.isFinite(parsed) && parsed >= 1) {
      return parsed;
    }
    return Math.max(1, this.pages(context).indexOf(page2) + 1);
  }
  async goToPage(pageNumber, options = {}) {
    const context = this.getContext();
    if (!context || pageNumber < 1) {
      return false;
    }
    const total = this.getTotalPages();
    if (total > 0 && pageNumber > total) {
      return false;
    }
    const pdfViewer = context.pdfViewer;
    if (pdfViewer) {
      try {
        if (typeof pdfViewer.scrollPageIntoView === "function") {
          pdfViewer.scrollPageIntoView({ pageNumber });
        } else {
          pdfViewer.currentPageNumber = pageNumber;
        }
      } catch (error) {
        console.warn("yh-inklight: pdf viewer navigation failed, falling back to DOM scroll", error);
      }
    }
    const page2 = await this.waitForPage(pageNumber, context);
    if (!page2 || options.valid?.() === false) {
      return false;
    }
    page2.scrollIntoView({ block: options.block ?? "center" });
    if (options.flash ?? true) {
      this.flashPage(page2);
    }
    return true;
  }
  onPageReady(callback) {
    const context = this.getContext();
    if (!context) {
      return false;
    }
    for (const page2 of this.pages(context)) {
      callback(this.pageNumber(page2, context), page2, false);
    }
    return this.registerPdfEvent(context, "pagerendered", (data) => {
      const payload = data;
      const pageNumber = this.validPage(payload.pageNumber);
      const page2 = payload.source?.div ?? (pageNumber ? this.pageElement(pageNumber, context) : null);
      if (pageNumber && page2) {
        callback(pageNumber, page2, true);
      }
    });
  }
  onTextLayerReady(callback) {
    const context = this.getContext();
    if (!context) {
      return false;
    }
    context.pdfViewer?._pages?.forEach((pageView, index) => {
      if (pageView.textLayer && pageView.div) {
        callback(index + 1, pageView.div, false);
      }
    });
    return this.registerPdfEvent(context, "textlayerrendered", (data) => {
      const payload = data;
      const pageNumber = this.validPage(payload.pageNumber);
      const page2 = payload.source?.div ?? (pageNumber ? this.pageElement(pageNumber, context) : null);
      if (pageNumber && page2) {
        callback(pageNumber, page2, true);
      }
    });
  }
  flashPage(page2) {
    page2.addClass("yh-flash-target");
    window.setTimeout(() => page2.removeClass("yh-flash-target"), 850);
  }
  async waitForPage(pageNumber, context) {
    const immediate = this.pageElement(pageNumber, context);
    if (immediate) {
      return immediate;
    }
    return new Promise((resolve) => {
      let attempts = 0;
      const tick = () => {
        const page2 = this.pageElement(pageNumber, context);
        if (page2 || attempts >= 20) {
          resolve(page2);
          return;
        }
        attempts += 1;
        window.setTimeout(tick, 50);
      };
      tick();
    });
  }
  registerPdfEvent(context, name, callback) {
    const eventBus = context.eventBus;
    if (typeof eventBus?.on !== "function") {
      return false;
    }
    eventBus.on(name, callback);
    this.component.register(() => eventBus.off?.(name, callback));
    return true;
  }
  computePageFromViewport(context) {
    const pages = this.pages(context);
    if (pages.length === 0) {
      return 0;
    }
    const viewport = context.viewerEl.getBoundingClientRect();
    const centerY = viewport.top + viewport.height / 2;
    let closestPage = 1;
    let closestDist = Infinity;
    for (const page2 of pages) {
      const rect = page2.getBoundingClientRect();
      const dist = Math.abs(rect.top + rect.height / 2 - centerY);
      if (dist < closestDist) {
        closestDist = dist;
        closestPage = this.pageNumber(page2, context);
      }
    }
    return closestPage;
  }
  readActivePageInput() {
    const active = this.app.workspace.activeLeaf?.view;
    const root = active?.containerEl ?? document.querySelector(".workspace-leaf.mod-active");
    const input = root?.querySelector("input[data-page], input.pdf-page-input");
    const parsed = input?.value ? Number.parseInt(input.value, 10) : NaN;
    return Number.isFinite(parsed) ? parsed : 0;
  }
  getGlobalPdfViewerAppPage() {
    const pdfViewerApp = window.PDFViewerApp;
    return pdfViewerApp?.page ?? pdfViewerApp?.pdfViewer?.currentPageNumber ?? 0;
  }
  getGlobalObsidianViewer() {
    const pdfViewerApp = window.PDFViewerApp;
    return pdfViewerApp ?? null;
  }
  getGlobalPdfViewer() {
    const pdfViewerApp = window.PDFViewerApp;
    return pdfViewerApp?.pdfViewer ?? null;
  }
  validPage(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 1 ? Math.floor(value) : null;
  }
};

// src/pdf/textLayerAnchor.ts
function textRangeFromSelection(pageEl, range) {
  const start = textLayerNode(pageEl, range.startContainer);
  const end = textLayerNode(pageEl, range.endContainer);
  if (!start || !end) {
    return null;
  }
  const beginIndex = Number.parseInt(start.dataset.idx ?? "", 10);
  const endIndex = Number.parseInt(end.dataset.idx ?? "", 10);
  if (!Number.isFinite(beginIndex) || !Number.isFinite(endIndex)) {
    return null;
  }
  return {
    beginIndex,
    beginOffset: offsetWithin(start, range.startContainer, range.startOffset),
    endIndex,
    endOffset: offsetWithin(end, range.endContainer, range.endOffset)
  };
}
function textLayerNode(pageEl, node) {
  let current = node;
  while (current && current !== pageEl) {
    if (current.nodeType === 1 && current.dataset?.idx !== void 0) {
      return current;
    }
    current = current.parentNode;
  }
  return null;
}
function offsetWithin(root, target, rangeOffset) {
  if (root === target) {
    const range = root.ownerDocument.createRange();
    range.setStart(root, 0);
    range.setEnd(root, rangeOffset);
    return range.toString().length;
  }
  let offset2 = 0;
  const iterator = root.ownerDocument.createNodeIterator(root, NodeFilter.SHOW_TEXT);
  for (let node = iterator.nextNode(); node; node = iterator.nextNode()) {
    if (node === target) {
      return offset2 + rangeOffset;
    }
    offset2 += node.textContent?.length ?? 0;
  }
  return offset2 + rangeOffset;
}

// src/pdf/pdfSelection.ts
var excluded = ".internal-embed, .pdf-embed, .sidebar, .modal-container, input, textarea, [contenteditable=true]";
function pageFor(node, viewer) {
  const element = node.nodeType === 1 ? node : node.parentElement;
  const page2 = element?.closest(".textLayer")?.closest(".page[data-page-number]");
  if (!page2 || element?.closest(excluded) || page2.closest(".pdfViewer") !== viewer) return null;
  return page2;
}
function ownsPage(source, page2, number) {
  return loadedPdfPage(source.child, number) === page2 && page2.isConnected && page2.closest(".pdfViewer") === source.viewer;
}
function sourceCheck(source, pages) {
  const { path, stat: { mtime, size } } = source.file;
  const identities = new WeakSet([source.file, source.doc, source.leaf, source.viewer, source.child]);
  const pdf = source.pdf;
  if (pdf && typeof pdf === "object") identities.add(pdf);
  const numbers = [...pages.keys()];
  for (const page2 of pages.values()) {
    identities.add(page2);
    const layer = page2.querySelector(".textLayer");
    if (layer) identities.add(layer);
  }
  const hasPdf = !!pdf;
  return (next) => {
    if (!next || !identities.has(next.file) || !identities.has(next.doc) || !identities.has(next.leaf) || !identities.has(next.viewer) || !identities.has(next.child) || next.file.path !== path || next.file.stat.mtime !== mtime || next.file.stat.size !== size || (hasPdf ? !next.pdf || typeof next.pdf !== "object" || !identities.has(next.pdf) : !!next.pdf)) return false;
    return numbers.every((number) => {
      const page2 = loadedPdfPage(next.child, number);
      const layer = page2?.querySelector(".textLayer");
      return !!page2 && !!layer && identities.has(page2) && identities.has(layer) && page2.isConnected && Number(page2.dataset.pageNumber) === number && page2.closest(".pdfViewer") === next.viewer;
    });
  };
}
function takePdfSelection(source) {
  const { doc, viewer, file } = source;
  const selection = doc.getSelection();
  const selectedText = selection?.toString().trim();
  if (!selection || selection.isCollapsed || !selectedText || doc.activeElement?.matches("input, textarea, [contenteditable=true]")) return null;
  const pages = /* @__PURE__ */ new Map();
  const rects = [];
  let textRange;
  for (let i3 = 0; i3 < selection.rangeCount; i3++) {
    const range = selection.getRangeAt(i3);
    const first = pageFor(range.startContainer, viewer);
    const last = pageFor(range.endContainer, viewer);
    if (!first || !last) return null;
    const start = Number(first.dataset.pageNumber);
    const end = Number(last.dataset.pageNumber);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start || !ownsPage(source, first, start) || !ownsPage(source, last, end)) return null;
    if (first === last) textRange ?? (textRange = textRangeFromSelection(first, range) ?? void 0);
    let page2 = first;
    for (let number = start; number <= end; number++) {
      if (!page2 || Number(page2.dataset.pageNumber) !== number || !ownsPage(source, page2, number)) return null;
      const layer = page2.querySelector(".textLayer");
      if (!layer || layer.closest(excluded) || !layer.hasChildNodes() || page2 === first && !layer.contains(range.startContainer) || page2 === last && !layer.contains(range.endContainer)) return null;
      const part = range.cloneRange();
      if (page2 !== first) part.setStart(layer, 0);
      if (page2 !== last) part.setEnd(layer, layer.childNodes.length);
      const box = page2.getBoundingClientRect();
      if (!box.width || !box.height) return null;
      const before = rects.length;
      for (const rect of Array.from(part.getClientRects())) {
        if (rect.width < 1 || rect.height < 1) continue;
        const x3 = rect.left + rect.width / 2, y3 = rect.top + rect.height / 2;
        if (!(x3 >= box.left && x3 <= box.right && y3 >= box.top && y3 <= box.bottom)) return null;
        const left = Math.max(0, (rect.left - box.left) / box.width);
        const top = Math.max(0, (rect.top - box.top) / box.height);
        const width = Math.min(1, (rect.right - box.left) / box.width) - left;
        const height = Math.min(1, (rect.bottom - box.top) / box.height) - top;
        rects.push({ pageNumber: number, left, top, width, height });
      }
      if (rects.length === before) return null;
      pages.set(number, page2);
      page2 = page2.nextElementSibling;
    }
  }
  if (!rects.length) return null;
  const intent = { file, anchor: { selectedText, rects, pageNumber: rects[0].pageNumber, textRange }, current: sourceCheck(source, pages) };
  selection.removeAllRanges();
  return intent;
}

// src/pdf/pdfAnnotationLayer.ts
var PdfAnnotationLayer = class {
  constructor(options) {
    this.options = options;
    this.root = null;
    this.popover = null;
    this.observer = null;
    this.frame = null;
    this.intent = null;
    this.selectionDocument = null;
    this.submitting = false;
    this.currentPage = 0;
    this.progressRevision = 0;
    this.progressViewer = null;
    this.pageIndex = /* @__PURE__ */ new Map();
    this.indexedDocument = null;
    this.progressSaveTimer = null;
    this.sessionFilePath = "";
    this.lifecycleHost = null;
    this.resizeObserver = null;
    this.renderRevision = 0;
    this.disposed = false;
    this.overlaySignature = "";
    this.onSelectionChange = () => {
      const selection = this.selectionDocument?.getSelection();
      if (this.intent && selection && !selection.isCollapsed && selection.anchorNode?.parentElement?.closest(".textLayer")) {
        this.intent = null;
      }
    };
    this.scheduleRender = () => {
      if (this.disposed) return;
      this.renderRevision++;
      if (this.frame !== null) {
        return;
      }
      this.frame = requestAnimationFrame(() => {
        this.frame = null;
        void this.render();
      });
    };
  }
  get viewerAdapter() {
    return this.options.viewerAdapter;
  }
  register() {
    const { app, component } = this.options;
    this.watchSelectionDocument();
    component.registerEvent(app.workspace.on("file-open", () => this.changeSource()));
    component.registerEvent(app.workspace.on("window-close", (_2, win) => {
      if (this.selectionDocument?.defaultView === win) this.changeSource();
    }));
    const sourceChanged = (file) => {
      if (this.intent?.file === file || app.workspace.getActiveFile() === file) this.changeSource();
    };
    component.registerEvent(app.vault.on("rename", sourceChanged));
    component.registerEvent(app.vault.on("modify", sourceChanged));
    component.registerEvent(app.vault.on("delete", sourceChanged));
    this.options.component.registerDomEvent(document, "click", (event) => {
      void this.handleClick(event);
    });
    this.options.component.registerEvent(
      this.options.app.workspace.on("active-leaf-change", () => {
        this.changeSource();
        this.scheduleRender();
      })
    );
    this.options.component.registerEvent(
      this.options.app.workspace.on("layout-change", () => this.scheduleRender())
    );
    this.options.component.registerDomEvent(document, "scroll", (event) => {
      if (this.lifecycleHost && event.target instanceof Node && this.lifecycleHost.contains(event.target)) {
        this.updateCurrentPage();
        this.scheduleRender();
      }
    }, { passive: true, capture: true });
    this.observer = new MutationObserver((records2) => {
      if (records2.some((record) => !isPdfOverlayMutation(record))) this.scheduleRender();
    });
    if (typeof ResizeObserver !== "undefined") this.resizeObserver = new ResizeObserver(() => this.scheduleRender());
    this.options.component.register(() => this.destroy());
    this.scheduleRender();
  }
  watchSelectionDocument() {
    const doc = this.disposed ? null : this.viewerAdapter.getLeafDocument();
    if (doc === this.selectionDocument) return;
    this.selectionDocument?.removeEventListener("selectionchange", this.onSelectionChange);
    this.selectionDocument = doc;
    doc?.addEventListener("selectionchange", this.onSelectionChange);
  }
  changeSource() {
    this.cancelProgress();
    this.intent = null;
    const previous = this.selectionDocument;
    this.watchSelectionDocument();
    for (const doc of /* @__PURE__ */ new Set([previous, this.selectionDocument])) {
      const selection = doc?.getSelection();
      if (selection?.anchorNode?.parentElement?.closest(".workspace-leaf-content[data-type='pdf'] .textLayer")) {
        selection.removeAllRanges();
      }
    }
  }
  beginSelection() {
    if (this.disposed) return null;
    this.watchSelectionDocument();
    const source = this.viewerAdapter.getSelectionContext();
    const intent = source && takePdfSelection(source);
    if (!intent) {
      new import_obsidian7.Notice("\u8BF7\u5728\u5F53\u524D PDF \u4E2D\u91CD\u65B0\u9009\u4E2D\u6587\u5B57\u3002");
      return null;
    }
    this.intent = intent;
    this.submitting = false;
    return this.intent;
  }
  cancelSelection(intent) {
    if (this.intent === intent) this.intent = null;
  }
  async submit(intent, add) {
    const valid = () => !this.disposed && this.intent === intent && intent.current(this.viewerAdapter.getSelectionContext());
    if (this.submitting && this.intent === intent) return false;
    if (!valid()) {
      new import_obsidian7.Notice("PDF \u6216\u9009\u533A\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u4E2D\u6587\u5B57\u3002");
      return false;
    }
    this.submitting = true;
    try {
      await add(valid);
      this.scheduleRender();
      return true;
    } catch (error) {
      if (!valid()) new import_obsidian7.Notice("PDF \u6216\u9009\u533A\u5DF2\u53D8\u5316\uFF0C\u8BF7\u6838\u5BF9\u6279\u6CE8\u540E\u91CD\u65B0\u9009\u62E9\u3002");
      else {
        new import_obsidian7.Notice("\u672A\u80FD\u786E\u8BA4 PDF \u6279\u6CE8\u5DF2\u4FDD\u5B58\uFF0C\u8BF7\u6838\u5BF9\u6279\u6CE8\u5217\u8868\u540E\u518D\u64CD\u4F5C\u3002");
        console.error("yh-inklight: PDF annotation not confirmed", error);
      }
      return false;
    } finally {
      this.cancelSelection(intent);
    }
  }
  async createHighlight(color) {
    const intent = this.beginSelection();
    if (!intent) return false;
    return this.submit(intent, (valid) => this.options.addHighlight(intent.file, {
      id: crypto.randomUUID(),
      color,
      anchor: intent.anchor,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    }, valid));
  }
  async createComment(intent, color, content, author, title = "", tagId, tagLabelSnapshot) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    return this.submit(intent, (valid) => this.options.addComment(intent.file, {
      id: crypto.randomUUID(),
      anchor: intent.anchor,
      title,
      tagId,
      tagLabelSnapshot,
      content,
      color,
      position: { offsetX: 0, offsetY: 0 },
      collapsed: false,
      author,
      createdAt: now,
      updatedAt: now,
      replies: [],
      resolved: false
    }, valid));
  }
  isPdfActive() {
    return this.viewerAdapter.isPdfActive();
  }
  refresh() {
    this.scheduleRender();
  }
  /** 实时计算当前视口中心的页码（不依赖缓存的 currentPage）。 */
  computeCurrentPage() {
    return this.viewerAdapter.getCurrentPageNumber();
  }
  /** 当前正在阅读的页码（供主命令调用）。 */
  getCurrentPageNumber() {
    const live = this.computeCurrentPage();
    if (live >= 1) {
      this.currentPage = live;
    }
    return this.currentPage;
  }
  /** 当前打开的 PDF 文件（供主命令调用）。 */
  getActiveFile() {
    return this.viewerAdapter.getActiveFile();
  }
  // ===== PDF 目录（Phase 5 P3） =====
  /** 获取 PDF 大纲/目录（来自 pdf.js）。 */
  async getOutline() {
    const result = [];
    try {
      const pdfViewerApp = window.PDFViewerApp;
      const pdfViewer = pdfViewerApp?.pdfViewer;
      const pdfDocument = pdfViewer?.pdfDocument;
      if (!pdfDocument?.getOutline) return result;
      const outline = await pdfDocument.getOutline();
      if (!Array.isArray(outline)) return result;
      for (const item of outline) {
        const title = String(item.title ?? "");
        if (!title) continue;
        const pageNum = await this.outlineDestToPage(item);
        const children = [];
        if (Array.isArray(item.items)) {
          for (const child of item.items) {
            const childTitle = String(child.title ?? "");
            if (!childTitle) continue;
            children.push({ title: childTitle, pageNumber: await this.outlineDestToPage(child) });
          }
        }
        result.push({ title, pageNumber: pageNum, children });
      }
    } catch (e3) {
      console.warn("yh-inklight: PDF getOutline failed", e3);
    }
    return result;
  }
  /** 解析 pdf.js outline item 的目标页码。 */
  async outlineDestToPage(item) {
    try {
      const dest = item.dest;
      if (typeof dest === "string") {
        const pdfViewerApp = window.PDFViewerApp;
        const pdfViewer = pdfViewerApp?.pdfViewer;
        const pdfDocument = pdfViewer?.pdfDocument;
        if (pdfDocument?.getPageIndex) {
          const idx = await pdfDocument.getPageIndex(dest);
          return idx >= 0 ? idx + 1 : 0;
        }
      }
      if (Array.isArray(dest) && dest.length > 0) {
        const ref = dest[0];
        if (ref?.num !== void 0) {
          const pdfViewerApp = window.PDFViewerApp;
          const pdfViewer = pdfViewerApp?.pdfViewer;
          const pdfDocument = pdfViewer?.pdfDocument;
          if (pdfDocument?.getPageIndex) {
            const idx = await pdfDocument.getPageIndex(ref);
            return idx >= 0 ? idx + 1 : 0;
          }
        }
      }
    } catch {
    }
    return 0;
  }
  // ===== PDF 阅读进度（Phase 5 P1） =====
  cancelProgress() {
    this.progressRevision++;
    if (this.progressSaveTimer !== null) window.clearTimeout(this.progressSaveTimer);
    this.progressSaveTimer = null;
    this.progressViewer = null;
    this.sessionFilePath = "";
    this.currentPage = 0;
  }
  progressState() {
    if (this.disposed || !this.options.getSettings().pdfProgressTracking) return null;
    const state = this.viewerAdapter.getProgressState();
    if (!state || state.page < 1 || state.page > state.total || state.viewer.ownerDocument.hidden) return null;
    return state;
  }
  captureProgress() {
    const state = this.progressState();
    if (!state) return null;
    const path = state.file.path;
    const revision = ++this.progressRevision;
    const valid = () => {
      const live = this.progressState();
      return this.progressRevision === revision && live?.file === state.file && live.file.path === path && live.viewer === state.viewer && live.pdf === state.pdf && live.total === state.total;
    };
    this.sessionFilePath = path;
    this.progressViewer = state.viewer;
    return { ...state, valid };
  }
  async restoreProgress() {
    const session = this.captureProgress();
    if (!session) return;
    const progress = await this.options.getProgress(session.file);
    if (!progress || !session.valid() || progress.pageNumber < 1 || progress.pageNumber > session.total) return;
    const moved = await this.viewerAdapter.goToPage(progress.pageNumber, { flash: true, block: "center", valid: session.valid });
    if (moved && session.valid()) this.currentPage = progress.pageNumber;
  }
  updateCurrentPage() {
    const state = this.progressState();
    if (!state) {
      this.cancelProgress();
      return;
    }
    if (state.page === this.currentPage && this.progressViewer === state.viewer && state.file.path === this.sessionFilePath) return;
    const session = this.captureProgress();
    if (!session) return;
    this.currentPage = session.page;
    if (this.progressSaveTimer !== null) window.clearTimeout(this.progressSaveTimer);
    this.progressSaveTimer = window.setTimeout(() => {
      this.progressSaveTimer = null;
      if (!session.valid() || this.progressState()?.page !== session.page) return;
      void this.options.saveProgress(session.file, {
        pageNumber: session.page,
        totalPages: session.total,
        percent: session.page / session.total,
        lastRead: (/* @__PURE__ */ new Date()).toISOString()
      }).catch((error) => console.warn("yh-inklight: PDF progress", error));
    }, 2e3);
  }
  destroy() {
    this.disposed = true;
    this.indexedDocument = null;
    this.pageIndex.clear();
    this.changeSource();
    this.renderRevision++;
    if (this.frame !== null) {
      cancelAnimationFrame(this.frame);
    }
    if (this.progressSaveTimer !== null) {
      window.clearTimeout(this.progressSaveTimer);
    }
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    this.lifecycleHost = null;
    this.root?.remove();
    this.popover?.remove();
  }
  async render() {
    const revision = this.renderRevision;
    if (this.disposed) return;
    const context = this.viewerAdapter.getContext();
    if (!context) {
      this.observer?.disconnect();
      this.resizeObserver?.disconnect();
      this.lifecycleHost = null;
      this.root?.remove();
      this.root = null;
      return;
    }
    const { file, viewerEl: viewer } = context;
    this.attachViewerLifecycle(context.viewerEl);
    const document2 = await this.options.getDocument(file);
    const current = this.viewerAdapter.getContext();
    if (this.disposed || revision !== this.renderRevision || current?.viewerEl !== viewer || current.file.path !== file.path) return;
    const host = viewer.closest(".workspace-leaf-content") ?? viewer;
    if (!host.classList.contains("yh-pdf-host")) host.addClass("yh-pdf-host");
    if (!this.root || this.root.parentElement !== host) {
      this.root?.remove();
      this.root = host.createDiv({ cls: "yh-pdf-layer" });
      this.overlaySignature = "";
    }
    this.renderHighlights(host, document2);
    if (this.sessionFilePath !== file.path || this.progressViewer !== viewer) {
      void this.restoreProgress().catch((error) => console.warn("yh-inklight: PDF restore", error));
    }
  }
  renderHighlights(host, document2) {
    if (!this.root) {
      return;
    }
    const hostRect = host.getBoundingClientRect();
    const viewerRect = this.lifecycleHost?.getBoundingClientRect();
    if (!viewerRect) return;
    if (this.indexedDocument !== document2) {
      this.indexedDocument = document2;
      this.pageIndex.clear();
      const active = document2.pdfHighlights.filter((h3) => !h3.orphaned);
      const { attached } = associate(active, document2.pdfComments, conflictingIds(document2));
      for (const item of [...active, ...document2.pdfComments.filter((c2) => !attached.has(c2))]) {
        if (item.orphaned) continue;
        for (const rect of item.anchor.rects) {
          const bucket = this.pageIndex.get(rect.pageNumber) ?? [];
          bucket.push({ id: item.id, color: item.color, rect });
          this.pageIndex.set(rect.pageNumber, bucket);
        }
      }
    }
    const pages = this.pages();
    let lo = 0, hi = pages.length;
    while (lo < hi) {
      const mid = lo + hi >>> 1;
      if (pages[mid].getBoundingClientRect().bottom < viewerRect.top - 200) lo = mid + 1;
      else hi = mid;
    }
    const overlays = [];
    for (let i3 = lo; i3 < pages.length; i3++) {
      const page2 = pages[i3];
      const box = page2.getBoundingClientRect();
      if (box.top > viewerRect.bottom + 200) break;
      if (box.right < viewerRect.left - 200 || box.left > viewerRect.right + 200 || !box.height) continue;
      for (const { id, color, rect } of this.pageIndex.get(this.pageNumber(page2)) ?? []) {
        overlays.push({
          id,
          color,
          left: box.left - hostRect.left + rect.left * box.width,
          top: box.top - hostRect.top + rect.top * box.height,
          width: rect.width * box.width,
          height: rect.height * box.height
        });
      }
    }
    const signature = JSON.stringify(overlays);
    if (signature === this.overlaySignature && this.root.childElementCount === overlays.length) return;
    const fragment = this.root.ownerDocument.createDocumentFragment();
    for (const overlay of overlays) {
      const highlight = this.root.ownerDocument.createElement("div");
      highlight.className = `yh-pdf-highlight yh-pdf-highlight--${overlay.color}`;
      highlight.dataset.yhId = overlay.id;
      highlight.dataset.yhColor = overlay.color;
      for (const name of ["left", "top", "width", "height"]) highlight.style[name] = `${overlay[name]}px`;
      highlight.style.setProperty("background-color", pdfHighlightBackground(overlay.color), "important");
      fragment.appendChild(highlight);
    }
    this.observer?.disconnect();
    this.root.replaceChildren(fragment);
    this.overlaySignature = signature;
    this.observeViewer();
  }
  attachViewerLifecycle(host) {
    if (this.lifecycleHost === host) {
      return;
    }
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    this.lifecycleHost = host;
    this.observeViewer();
    this.resizeObserver?.observe(host);
  }
  observeViewer() {
    if (!this.disposed && this.lifecycleHost) this.observer?.observe(this.lifecycleHost, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"]
    });
  }
  async handleClick(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const highlight = target.closest(".yh-pdf-highlight");
    if (!highlight) {
      if (!target.closest(".yh-pdf-popover")) {
        this.hidePopover();
      }
      return;
    }
    const file = this.activePdfFile();
    const id = highlight.dataset.yhId;
    if (!file || !id) {
      return;
    }
    const document2 = this.options.getCachedDocument(file.path) ?? await this.options.getDocument(file);
    const annotation = document2.pdfComments.find((item) => item.id === id) ?? document2.pdfHighlights.find((item) => item.id === id);
    if (!annotation) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.showPopover(file.path, highlight.getBoundingClientRect(), annotation);
  }
  showPopover(sourcePath, rect, annotation) {
    this.hidePopover();
    this.popover = document.body.createDiv({ cls: "yh-pdf-popover yh-annotation-popover is-visible" });
    const header = this.popover.createDiv({ cls: "yh-popover-header" });
    header.createSpan({ cls: "yh-popover-title", text: `PDF \u7B2C ${annotation.anchor.pageNumber} \u9875` });
    const close = header.createEl("button", { cls: "yh-icon-button", attr: { type: "button", title: "\u5173\u95ED" } });
    (0, import_obsidian7.setIcon)(close, "x");
    close.addEventListener("click", () => this.hidePopover());
    const card = this.popover.createDiv({
      cls: "yh-popover-card",
      attr: { "data-yh-color": annotation.color, "data-yh-id": annotation.id }
    });
    card.createDiv({ cls: "yh-popover-quote", text: annotation.anchor.selectedText });
    if ("content" in annotation && annotation.content) {
      const body = card.createDiv({ cls: "yh-popover-body" });
      import_obsidian7.MarkdownRenderer.render(this.options.app, annotation.content, body, sourcePath, this.options.component);
    }
    const width = Math.min(320, window.innerWidth - 24);
    this.popover.style.width = `${width}px`;
    this.popover.style.left = `${Math.max(12, Math.min(window.innerWidth - width - 12, rect.left))}px`;
    this.popover.style.top = `${Math.max(12, Math.min(window.innerHeight - 240, rect.bottom + 8))}px`;
  }
  hidePopover() {
    this.popover?.remove();
    this.popover = null;
  }
  pages() {
    return this.viewerAdapter.pages();
  }
  pageNumber(page2) {
    return this.viewerAdapter.pageNumber(page2);
  }
  activePdfFile() {
    return this.viewerAdapter.getActiveFile();
  }
};
function isPdfOverlayMutation(record) {
  const own = (node) => {
    const element = node.nodeType === 1 ? node : node.parentElement;
    return Boolean(element?.closest(".yh-pdf-layer, .yh-pdf-popover"));
  };
  if (own(record.target)) return true;
  const changed = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
  return changed.length > 0 && changed.every(own);
}
function pdfHighlightBackground(color) {
  const colors = {
    yellow: "rgba(255, 213, 0, 0.35)",
    orange: "rgba(255, 140, 0, 0.35)",
    pink: "rgba(255, 105, 180, 0.35)",
    green: "rgba(82, 196, 26, 0.35)",
    blue: "rgba(22, 119, 255, 0.35)",
    purple: "rgba(114, 46, 209, 0.35)"
  };
  return colors[color] ?? colors.yellow;
}

// src/links/annotationLinkService.ts
var import_obsidian8 = require("obsidian");

// src/links/annotationLink.ts
function createAnnotationUri(filePath, annotationId) {
  return `obsidian://inklight?file=${encodeURIComponent(filePath)}&id=${encodeURIComponent(annotationId)}`;
}
function readProtocolParam(value) {
  if (typeof value !== "string") {
    return "";
  }
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// src/links/annotationLinkService.ts
var AnnotationLinkService = class {
  constructor(app, store, navigator2) {
    this.app = app;
    this.store = store;
    this.navigator = navigator2;
  }
  createUri(filePath, annotationId) {
    return createAnnotationUri(filePath, annotationId);
  }
  async open(params) {
    if (!params.file || !params.id) {
      new import_obsidian8.Notice("\u58A8\u5149\u6279\u6CE8\u94FE\u63A5\u65E0\u6548");
      return false;
    }
    try {
      return await this.resolveLink(params);
    } catch {
      new import_obsidian8.Notice("\u65E0\u6CD5\u552F\u4E00\u8BFB\u53D6\u6279\u6CE8\uFF0C\u5DF2\u505C\u6B62\u8DF3\u8F6C");
      return false;
    }
  }
  async resolveLink(params) {
    let target = await this.store.findAnnotationTarget(params.file, params.id);
    if (!target) {
      const candidates = await this.store.findAnnotationTargets(params.id);
      if (candidates.length === 1) {
        target = candidates[0];
      } else if (candidates.length > 1) {
        new import_obsidian8.Notice("\u627E\u5230\u591A\u4E2A\u540C ID \u6279\u6CE8\uFF0C\u5DF2\u505C\u6B62\u8DF3\u8F6C\u4EE5\u4FDD\u62A4\u6570\u636E");
        return false;
      }
    }
    if (!target) {
      const file = this.app.vault.getAbstractFileByPath(params.file);
      if (file instanceof import_obsidian8.TFile) {
        const leaf = this.app.workspace.getLeaf("tab");
        await leaf.openFile(file);
        this.app.workspace.revealLeaf(leaf);
        new import_obsidian8.Notice("\u6279\u6CE8\u5DF2\u5220\u9664\u6216\u5C1A\u672A\u540C\u6B65");
      } else {
        new import_obsidian8.Notice("\u627E\u4E0D\u5230\u6279\u6CE8\u6765\u6E90\u6587\u4EF6");
      }
      return false;
    }
    return this.openTarget(target);
  }
  async openLegacyEpub(filePath, cfi) {
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof import_obsidian8.TFile)) {
      new import_obsidian8.Notice("\u627E\u4E0D\u5230\u5BF9\u5E94\u7535\u5B50\u4E66\u6587\u4EF6");
      return false;
    }
    return this.navigator.openEpub(file, { cfiRange: cfi, selectedText: "", chapter: "" }, "");
  }
  async openTarget(target) {
    const file = this.app.vault.getAbstractFileByPath(target.filePath);
    if (!(file instanceof import_obsidian8.TFile)) {
      new import_obsidian8.Notice("\u627E\u4E0D\u5230\u6279\u6CE8\u6765\u6E90\u6587\u4EF6");
      return false;
    }
    if (target.mode === "md") {
      const source = await this.app.vault.cachedRead(file);
      const resolved = resolveTextAnchor(source, target.anchor);
      if (resolved.orphaned) {
        new import_obsidian8.Notice("\u539F\u6587\u5DF2\u53D8\u5316\uFF0C\u65E0\u6CD5\u53EF\u9760\u5B9A\u4F4D\u8BE5\u6279\u6CE8");
        return false;
      }
      return this.navigator.openMarkdown(file, resolved.anchor, target.id);
    }
    if (target.mode === "pdf") {
      return this.navigator.openPdf(file, target.anchor);
    }
    return this.navigator.openEpub(file, target.anchor, target.id);
  }
};

// src/settings/settingsTab.ts
var import_obsidian11 = require("obsidian");

// src/readingNotes/readingNoteBinding.ts
var import_obsidian10 = require("obsidian");

// src/readingNotes/readingNoteIdentity.ts
var import_obsidian9 = require("obsidian");

// src/readingNotes/readingNoteProjection.ts
var MANAGED_START = "<!-- yh-inklight:managed:start -->";
var MANAGED_END = "<!-- yh-inklight:managed:end -->";
function createEntry(mode, highlight, comment, tags) {
  const anchor = (highlight ?? comment).anchor;
  const page2 = "pageNumber" in anchor ? anchor.pageNumber : void 0;
  const chapter = "chapter" in anchor ? anchor.chapter : void 0;
  return {
    mode,
    id: (highlight ?? comment).id,
    page: page2,
    chapter,
    color: (highlight ?? comment).color,
    text: anchor.selectedText,
    content: comment ? "note" in comment ? comment.note : comment.content : "",
    tag: comment ? resolveAnnotationTag(tags, comment)?.name : void 0,
    createdAt: (highlight ?? comment).createdAt,
    updatedAt: comment?.updatedAt
  };
}
function collectEntries(document2, tags) {
  const result = [];
  const conflicts = conflictingIds(document2);
  if (conflicts.size) throw new Error("\u6279\u6CE8 ID \u51B2\u7A81\uFF0C\u5DF2\u505C\u6B62\u66F4\u65B0\u9605\u8BFB\u7B14\u8BB0");
  const pdf = associate(document2.pdfHighlights, document2.pdfComments, conflicts);
  const epub = associate(document2.epubHighlights, document2.epubComments, conflicts);
  for (const h3 of document2.pdfHighlights) result.push(createEntry("pdf", h3, pdf.primary.get(h3.id) ?? null, tags));
  for (const c2 of pdf.remaining) result.push(createEntry("pdf", null, c2, tags));
  for (const h3 of document2.epubHighlights) result.push(createEntry("epub", h3, epub.primary.get(h3.id) ?? null, tags));
  for (const c2 of epub.remaining) result.push(createEntry("epub", null, c2, tags));
  return result;
}
function compareAnnotations(left, right) {
  return left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id);
}
function compareEntries(left, right) {
  return compareAnnotations(left, right);
}
function blockLines(entry, sourcePath) {
  const location2 = entry.mode === "pdf" ? `\u7B2C ${entry.page ?? "?"} \u9875` : entry.chapter?.trim() || "\u7535\u5B50\u4E66";
  const lines = [
    `> [!inklight-${entry.mode}|${entry.color}] ${location2} ^${entry.mode}-${entry.id}`,
    ...entry.text.split(/\r?\n/).map((line) => `> ${line}`)
  ];
  if (entry.tag) lines.push(`> \u6807\u7B7E\uFF1A${entry.tag}`);
  if (entry.content.trim()) lines.push(...entry.content.split(/\r?\n/).map((line) => `> \u6279\u6CE8\uFF1A${line}`));
  lines.push(`> \u521B\u5EFA\uFF1A${entry.createdAt}`);
  if (entry.updatedAt) lines.push(`> \u66F4\u65B0\uFF1A${entry.updatedAt}`);
  lines.push(`> [\u8FD4\u56DE\u539F\u6587](${createAnnotationUri(sourcePath, entry.id)})`);
  return lines;
}
function renderReadingNoteProjection(document2, tags) {
  const mode = document2.filePath.toLowerCase().endsWith(".pdf") ? "pdf" : "epub";
  const entries = collectEntries(document2, tags).filter((entry) => entry.mode === mode).sort(compareEntries);
  const groups = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const group = entry.mode === "pdf" ? `pdf:${entry.page ?? 0}` : `epub:${entry.chapter?.trim() || "\u672A\u5B9A\u4F4D\u7AE0\u8282"}`;
    const items = groups.get(group) ?? [];
    items.push(entry);
    groups.set(group, items);
  }
  const keys = [...groups.keys()];
  if (entries.every((entry) => entry.mode === "pdf")) {
    keys.sort((left, right) => Number(left.slice(4)) - Number(right.slice(4)));
  }
  return keys.flatMap((key) => {
    const items = groups.get(key);
    const heading = key.startsWith("pdf:") ? `### \u7B2C ${key.slice(4)} \u9875` : `### ${key.slice(5)}`;
    return [heading, "", ...items.flatMap((entry) => [...blockLines(entry, document2.filePath), ""])];
  }).join("\n").trimEnd();
}
function replaceManagedSection(note, projection) {
  const { start, end } = managedRange(note);
  const before = note.slice(0, start + MANAGED_START.length);
  const after = note.slice(end);
  return `${before}
${projection ? `${projection}
` : ""}${after}`;
}
function managedRange(note) {
  const start = note.indexOf(MANAGED_START);
  const end = note.indexOf(MANAGED_END);
  if (start < 0 || end < 0 || start >= end || note.indexOf(MANAGED_START, start + MANAGED_START.length) >= 0 || note.indexOf(MANAGED_END, end + MANAGED_END.length) >= 0) {
    throw new Error("\u9605\u8BFB\u7B14\u8BB0\u53D7\u7BA1\u6807\u8BB0\u7F3A\u5931\u6216\u91CD\u590D\uFF0C\u5DF2\u505C\u6B62\u540C\u6B65\u4EE5\u4FDD\u62A4\u624B\u5199\u5185\u5BB9");
  }
  return { start, end };
}

// src/readingNotes/readingNoteIdentity.ts
function frontmatterBlock(content) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
  if (!match) throw new Error("\u9605\u8BFB\u7B14\u8BB0\u7F3A\u5C11\u58A8\u5149 frontmatter\uFF0C\u5DF2\u505C\u6B62\u5199\u5165");
  return { header: match[1], length: match[0].length };
}
function readReadingNoteIdentity(content) {
  const { header } = frontmatterBlock(content);
  const lines = header.split(/\r?\n/);
  if (["type:", "inklight-source:", "inklight-source-type:", "inklight-schema:"].some((key) => lines.filter((line) => line.startsWith(key)).length !== 1)) {
    throw new Error("\u9605\u8BFB\u7B14\u8BB0\u6765\u6E90\u5B57\u6BB5\u7F3A\u5931\u6216\u91CD\u590D\uFF0C\u5DF2\u505C\u6B62\u5199\u5165");
  }
  let metadata;
  try {
    metadata = (0, import_obsidian9.parseYaml)(header);
  } catch {
    throw new Error("\u9605\u8BFB\u7B14\u8BB0 frontmatter \u65E0\u6CD5\u89E3\u6790\uFF0C\u5DF2\u505C\u6B62\u5199\u5165");
  }
  const value = metadata && typeof metadata === "object" ? metadata : {};
  if (value.type !== "inklight-reading-note" || value["inklight-schema"] !== 1 || typeof value["inklight-source"] !== "string" || !value["inklight-source"].trim() || value["inklight-source-type"] !== "pdf" && value["inklight-source-type"] !== "ebook") {
    throw new Error("\u6587\u4EF6\u4E0D\u662F\u6709\u6548\u7684\u58A8\u5149\u9605\u8BFB\u7B14\u8BB0\uFF0C\u5DF2\u505C\u6B62\u5199\u5165");
  }
  return { sourcePath: value["inklight-source"], sourceType: value["inklight-source-type"] };
}
function assertReadingNoteIdentity(content, sourcePath) {
  const identity = readReadingNoteIdentity(content);
  const expectedType = sourcePath.toLowerCase().endsWith(".pdf") ? "pdf" : "ebook";
  if (identity.sourcePath !== (0, import_obsidian9.normalizePath)(sourcePath) || identity.sourceType !== expectedType) {
    throw new Error("\u9605\u8BFB\u7B14\u8BB0\u6765\u6E90\u4E0E sidecar \u7ED1\u5B9A\u4E0D\u4E00\u81F4\uFF0C\u5DF2\u505C\u6B62\u540C\u6B65\uFF1B\u8BF7\u901A\u8FC7\u547D\u4EE4\u786E\u8BA4\u7ED1\u5B9A");
  }
  managedRange(content);
}
function rewriteReadingNoteSource(content, oldPath, newPath, projection) {
  assertReadingNoteIdentity(content, oldPath);
  const { header, length } = frontmatterBlock(content);
  const sourceLines = header.split(/\r?\n/).filter((line) => line.startsWith("inklight-source:"));
  if (sourceLines.length !== 1) throw new Error("\u9605\u8BFB\u7B14\u8BB0\u6765\u6E90\u5B57\u6BB5\u91CD\u590D\u6216\u4E0D\u5728\u5355\u884C\uFF0C\u5DF2\u505C\u6B62\u8FC1\u79FB");
  const sourceLine = sourceLines[0];
  const oldLink = `\u6765\u6E90\uFF1A[[${oldPath}]]`;
  const linkPosition = content.indexOf(oldLink, length);
  const newLink = `\u6765\u6E90\uFF1A[[${newPath}]]`;
  const newLinkPosition = content.indexOf(newLink, length);
  const userSection = content.indexOf("## \u6211\u7684\u7B14\u8BB0", length);
  const boundary = userSection >= 0 && userSection < managedRange(content).start ? userSection : -1;
  const linkIsOld = linkPosition >= 0 && boundary >= 0 && linkPosition < boundary;
  const linkIsAlreadyNew = newLinkPosition >= 0 && boundary >= 0 && newLinkPosition < boundary;
  if (!linkIsOld && !linkIsAlreadyNew) {
    throw new Error("\u9605\u8BFB\u7B14\u8BB0\u6765\u6E90\u94FE\u63A5\u5DF2\u4FEE\u6539\uFF0C\u5DF2\u505C\u6B62\u8FC1\u79FB\u4EE5\u4FDD\u62A4\u624B\u5199\u5185\u5BB9");
  }
  const changedHeader = header.replace(sourceLine, `inklight-source: ${JSON.stringify((0, import_obsidian9.normalizePath)(newPath))}`);
  const updatedFrontmatter = content.slice(0, length).replace(header, changedHeader);
  const withHeader = updatedFrontmatter + content.slice(length);
  const adjustedLinkPosition = linkPosition + changedHeader.length - header.length;
  const changedLink = linkIsOld ? `${withHeader.slice(0, adjustedLinkPosition)}${newLink}${withHeader.slice(adjustedLinkPosition + oldLink.length)}` : withHeader;
  return projection === null ? changedLink : replaceManagedSection(changedLink, projection);
}

// src/readingNotes/readingNoteBinding.ts
function normalizeReadingNoteFolder(value) {
  const parts = value.trim().replace(/\\/g, "/").split("/");
  if (parts.some((part) => !part || part === "." || part === ".." || /[\u0000-\u001f]/.test(part))) return null;
  const path = (0, import_obsidian10.normalizePath)(parts.join("/"));
  return path && path !== "/" ? path : null;
}
function isReadingNoteSource(file) {
  const extension = file.extension.toLowerCase();
  return extension === "pdf" || SUPPORTED_BOOK_EXTENSIONS.includes(extension);
}
function readingNotePath(folder, source, collision = false) {
  const suffix = collision ? ` - ${hashPath(source.path)}` : "";
  return (0, import_obsidian10.normalizePath)(`${folder}/${source.basename} - \u9605\u8BFB\u7B14\u8BB0${suffix}.md`);
}
function initialReadingNote(source) {
  const kind = source.extension.toLowerCase() === "pdf" ? "pdf" : "ebook";
  return [
    "---",
    "type: inklight-reading-note",
    `inklight-source: ${JSON.stringify((0, import_obsidian10.normalizePath)(source.path))}`,
    `inklight-source-type: ${JSON.stringify(kind)}`,
    "inklight-schema: 1",
    "---",
    "",
    `\u6765\u6E90\uFF1A[[${source.path}]]`,
    "",
    "## \u6211\u7684\u7B14\u8BB0",
    "",
    "<!-- yh-inklight:managed:start -->",
    "<!-- yh-inklight:managed:end -->",
    ""
  ].join("\n");
}
function hashPath(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
var ReadingNoteBindingService = class {
  constructor(app, store) {
    this.app = app;
    this.store = store;
    this.pending = /* @__PURE__ */ new Map();
  }
  openOrCreate(source, folderSetting) {
    const existing = this.pending.get(source.path);
    if (existing) return existing;
    const task = this.createOrResolve(source, folderSetting).finally(() => this.pending.delete(source.path));
    this.pending.set(source.path, task);
    return task;
  }
  async createOrResolve(source, folderSetting) {
    if (!isReadingNoteSource(source)) throw new Error("\u8BF7\u5148\u6253\u5F00 PDF \u6216\u7535\u5B50\u4E66\u6587\u4EF6");
    const folder = normalizeReadingNoteFolder(folderSetting);
    if (!folder) throw new Error("\u9605\u8BFB\u7B14\u8BB0\u6587\u4EF6\u5939\u65E0\u6548\uFF0C\u8BF7\u5728\u8BBE\u7F6E\u4E2D\u586B\u5199 Vault \u5185\u7684\u6587\u4EF6\u5939\u8DEF\u5F84");
    const current = await this.store.getFreshDocument(source);
    if (current.readingNoteBinding) {
      const bound = this.app.vault.getAbstractFileByPath(current.readingNoteBinding.notePath);
      if (!(bound instanceof import_obsidian10.TFile) || bound.extension.toLowerCase() !== "md") {
        throw new Error(`\u7ED1\u5B9A\u7684\u9605\u8BFB\u7B14\u8BB0\u4E0D\u5B58\u5728\uFF1A${current.readingNoteBinding.notePath}`);
      }
      assertReadingNoteIdentity(await this.app.vault.read(bound), source.path);
      return bound;
    }
    const defaultPath = readingNotePath(folder, source);
    const path = this.app.vault.getAbstractFileByPath(defaultPath) || await this.app.vault.adapter.exists(defaultPath) ? readingNotePath(folder, source, true) : defaultPath;
    if (this.app.vault.getAbstractFileByPath(path) || await this.app.vault.adapter.exists(path)) {
      throw new Error(`\u9605\u8BFB\u7B14\u8BB0\u540D\u79F0\u5DF2\u88AB\u5360\u7528\uFF1A${path}\uFF0C\u672A\u8BA4\u9886\u73B0\u6709\u6587\u4EF6`);
    }
    await this.ensureFolder(folder);
    const note = await this.app.vault.create(path, initialReadingNote(source));
    try {
      const updated = await this.store.mutateDocument(source, (document2) => ({
        ...document2,
        lastModified: (/* @__PURE__ */ new Date()).toISOString(),
        readingNoteBinding: document2.readingNoteBinding ?? {
          notePath: note.path,
          schemaVersion: 1,
          boundAt: (/* @__PURE__ */ new Date()).toISOString()
        }
      }));
      if (updated.readingNoteBinding?.notePath !== note.path) {
        throw new Error("\u53E6\u4E00\u8BBE\u5907\u5DF2\u7ED1\u5B9A\u9605\u8BFB\u7B14\u8BB0\uFF0C\u8BF7\u91CD\u65B0\u6267\u884C\u547D\u4EE4");
      }
      return note;
    } catch (error) {
      if (await this.app.vault.cachedRead(note) === initialReadingNote(source)) {
        await this.app.vault.delete(note);
      }
      throw error;
    }
  }
  async confirmSource(source) {
    const document2 = await this.store.getFreshDocument(source);
    const notePath = document2.readingNoteBinding?.notePath;
    const note = notePath ? this.app.vault.getAbstractFileByPath(notePath) : null;
    if (!(note instanceof import_obsidian10.TFile)) throw new Error("\u5F53\u524D\u6587\u4EF6\u6CA1\u6709\u53EF\u786E\u8BA4\u7684\u9605\u8BFB\u7B14\u8BB0\u7ED1\u5B9A");
    const otherBinding = (await this.store.getIndexedDocuments()).find((candidate) => candidate.filePath !== source.path && candidate.readingNoteBinding?.notePath === note.path);
    if (otherBinding) throw new Error(`\u6B64\u9605\u8BFB\u7B14\u8BB0\u5DF2\u7ED1\u5B9A\u5230 ${otherBinding.filePath}\uFF0C\u4E0D\u80FD\u91CD\u65B0\u8BA4\u9886`);
    await this.app.vault.process(note, (content) => {
      const identity = readReadingNoteIdentity(content);
      const expectedType = source.extension.toLowerCase() === "pdf" ? "pdf" : "ebook";
      if (identity.sourceType !== expectedType) throw new Error("\u9605\u8BFB\u7B14\u8BB0\u683C\u5F0F\u4E0E\u5F53\u524D\u6587\u4EF6\u4E0D\u4E00\u81F4\uFF0C\u4E0D\u80FD\u786E\u8BA4\u7ED1\u5B9A");
      return rewriteReadingNoteSource(content, identity.sourcePath, source.path, null);
    });
  }
  async ensureFolder(path) {
    const parts = path.split("/");
    for (let index = 1; index <= parts.length; index++) {
      const partial = parts.slice(0, index).join("/");
      const existing = this.app.vault.getAbstractFileByPath(partial);
      if (existing instanceof import_obsidian10.TFolder) continue;
      if (existing) throw new Error(`\u9605\u8BFB\u7B14\u8BB0\u76EE\u5F55\u88AB\u6587\u4EF6\u5360\u7528\uFF1A${partial}`);
      await this.app.vault.createFolder(partial);
    }
  }
};

// src/storage/exportDestination.ts
function normalizeExportFolder(value) {
  if (typeof value !== "string") return null;
  const path = value.trim().replace(/\\/g, "/");
  if (!path || value.trim() === "/") return path;
  if (path.startsWith("/") || /[\x00-\x1f:*?"<>|]/.test(path)) return null;
  const parts = path.replace(/\/+$/, "").split("/");
  if (parts.some((part) => !part || /[. ]$/.test(part) || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part))) return null;
  return parts.join("/");
}

// src/settings/settingsTab.ts
var AnnotationSettingsTab = class extends import_obsidian11.PluginSettingTab {
  constructor(plugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
    this.customFontSaveTimer = null;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian11.Setting(containerEl).setName("\u58A8\u5149\u6279\u6CE8").setHeading();
    new import_obsidian11.Setting(containerEl).setName("\u9ED8\u8BA4\u9AD8\u4EAE\u989C\u8272").addDropdown((dropdown) => {
      for (const color of ANNOTATION_COLORS) {
        dropdown.addOption(color, COLOR_LABELS[color]);
      }
      dropdown.setValue(this.plugin.settings.defaultHighlightColor).onChange(async (value) => {
        this.plugin.settings.defaultHighlightColor = value;
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u9ED8\u8BA4\u4F5C\u8005").addText((text2) => {
      text2.setValue(this.plugin.settings.defaultAuthor).onChange(async (value) => {
        this.plugin.settings.defaultAuthor = value.trim() || "\u8BFB\u8005";
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u91CD\u547D\u540D\u65F6\u8FC1\u79FB\u6279\u6CE8").addToggle((toggle) => {
      toggle.setValue(this.plugin.settings.migrateOnRename).onChange(async (value) => {
        this.plugin.settings.migrateOnRename = value;
        await this.plugin.saveSettings();
      });
    });
    this.renderTagSettings();
    this.renderExportSettings();
    this.renderEpubSettings();
    this.renderPdfSettings();
    this.renderReadingNoteSettings();
  }
  renderExportSettings() {
    new import_obsidian11.Setting(this.containerEl).setName("\u624B\u52A8\u5BFC\u51FA \xB7 \u6279\u6CE8\u6458\u8981").setHeading();
    new import_obsidian11.Setting(this.containerEl).setName("\u6279\u6CE8\u5BFC\u51FA\u6587\u4EF6\u5939").setDesc("\u4EC5\u5F71\u54CD\u4E4B\u540E\u5BFC\u51FA\u7684 Markdown \u6458\u8981\u3002\u586B\u5199\u5E93\u5185\u8DEF\u5F84\uFF0C\u8F93\u5165 / \u4FDD\u5B58\u5230\u5E93\u6839\u76EE\u5F55\uFF1B\u7559\u7A7A\u65F6\u5355\u6587\u4EF6\u5BFC\u51FA\u4E0E\u539F\u6587\u540C\u76EE\u5F55\uFF0C\u5168\u5E93\u5BFC\u51FA\u5230\u5E93\u6839\u76EE\u5F55\u3002").addText((text2) => {
      text2.setValue(this.plugin.settings.exportFolder);
      new VaultFolderSuggest(this.app, text2.inputEl);
      text2.onChange(async (value) => {
        const folder = normalizeExportFolder(value);
        text2.inputEl.setCustomValidity(folder === null ? "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u5E93\u5185\u6587\u4EF6\u5939\u8DEF\u5F84" : "");
        if (folder === null) {
          text2.inputEl.reportValidity();
          return;
        }
        this.plugin.settings.exportFolder = folder;
        await this.plugin.saveSettings();
      });
    });
  }
  renderReadingNoteSettings() {
    const { containerEl } = this;
    new import_obsidian11.Setting(containerEl).setName("\u81EA\u52A8\u540C\u6B65 \xB7 \u9605\u8BFB\u7B14\u8BB0").setHeading();
    new import_obsidian11.Setting(containerEl).setName("\u9605\u8BFB\u7B14\u8BB0\u6587\u4EF6\u5939").setDesc("\u65B0\u5EFA PDF \u548C\u7535\u5B50\u4E66\u9605\u8BFB\u7B14\u8BB0\u65F6\u4F7F\u7528\u3002\u5DF2\u7ED1\u5B9A\u7684\u7B14\u8BB0\u4ECD\u5728\u539F\u4F4D\u7F6E\u540C\u6B65\uFF0C\u4E0D\u5F71\u54CD\u624B\u52A8\u5BFC\u51FA\u7684\u6458\u8981\u3002").addText((text2) => {
      text2.setValue(this.plugin.settings.readingNoteFolder);
      new VaultFolderSuggest(this.app, text2.inputEl);
      text2.onChange(async (value) => {
        const folder = normalizeReadingNoteFolder(value);
        if (!folder) {
          text2.inputEl.setCustomValidity("\u8BF7\u8F93\u5165 Vault \u5185\u7684\u975E\u7A7A\u6587\u4EF6\u5939\u8DEF\u5F84");
          return;
        }
        text2.inputEl.setCustomValidity("");
        this.plugin.settings.readingNoteFolder = folder;
        await this.plugin.saveSettings();
      });
    });
  }
  renderTagSettings() {
    const { containerEl } = this;
    new import_obsidian11.Setting(containerEl).setName("\u6279\u6CE8\u6807\u7B7E").setHeading();
    containerEl.createDiv({
      cls: "setting-item-description",
      text: `\u6807\u7B7E\u7528\u4E8E\u5206\u7C7B\u7B14\u8BB0\u548C\u60F3\u6CD5\u3002\u6700\u591A\u542F\u7528 ${MAX_ENABLED_ANNOTATION_TAGS} \u4E2A\uFF1B\u4FEE\u6539\u540D\u79F0\u4F1A\u7ACB\u5373\u540C\u6B65\u663E\u793A\uFF0C\u4E0D\u4F1A\u6279\u91CF\u6539\u5199\u6279\u6CE8\u6587\u4EF6\u3002`
    });
    const section = containerEl.createDiv({ cls: "yh-tag-settings" });
    let draft = this.plugin.settings.annotationTags.map((tag) => ({ ...tag }));
    const error = section.createDiv({ cls: "yh-tag-settings-error hidden" });
    const list = section.createDiv({ cls: "yh-tag-settings-list" });
    const actions = section.createDiv({ cls: "yh-tag-settings-actions" });
    const add = actions.createEl("button", { text: "\u6DFB\u52A0\u6807\u7B7E", attr: { type: "button" } });
    const reset = actions.createEl("button", { attr: { type: "button", title: "\u6062\u590D\u9ED8\u8BA4\u6807\u7B7E", "aria-label": "\u6062\u590D\u9ED8\u8BA4\u6807\u7B7E" } });
    (0, import_obsidian11.setIcon)(reset, "rotate-ccw");
    const save = actions.createEl("button", { text: "\u4FDD\u5B58\u6807\u7B7E", cls: "mod-cta", attr: { type: "button" } });
    const refreshValidation = () => {
      const validation = validateAnnotationTags(draft);
      error.toggleClass("hidden", !validation);
      error.setText(validation ?? "");
      save.disabled = Boolean(validation);
      add.disabled = draft.filter((tag) => tag.enabled).length >= MAX_ENABLED_ANNOTATION_TAGS;
    };
    const renderRows = () => {
      list.empty();
      draft.forEach((tag, index) => {
        const row = list.createDiv({ cls: "yh-tag-settings-row" });
        const icon = row.createEl("select", { cls: "dropdown", attr: { "aria-label": `${tag.name} \u56FE\u6807` } });
        for (const option of TAG_ICON_OPTIONS) {
          icon.createEl("option", { text: option.label, value: option.id });
        }
        icon.value = tag.icon;
        icon.addEventListener("change", () => {
          tag.icon = icon.value;
          refreshValidation();
        });
        const name = row.createEl("input", { cls: "text", attr: { type: "text", maxlength: "20", "aria-label": "\u6807\u7B7E\u540D\u79F0" } });
        name.value = tag.name;
        name.addEventListener("input", () => {
          tag.name = name.value;
          refreshValidation();
        });
        name.addEventListener("change", () => {
          tag.name = normalizeTagLabel(name.value);
          name.value = tag.name;
          refreshValidation();
        });
        const enabled = row.createEl("input", { attr: { type: "checkbox", "aria-label": `${tag.name} \u5DF2\u542F\u7528` } });
        enabled.checked = tag.enabled;
        enabled.addEventListener("change", () => {
          tag.enabled = enabled.checked;
          refreshValidation();
        });
        const up = row.createEl("button", { attr: { type: "button", title: "\u4E0A\u79FB", "aria-label": "\u4E0A\u79FB" } });
        (0, import_obsidian11.setIcon)(up, "chevron-up");
        up.disabled = index === 0;
        up.addEventListener("click", () => {
          [draft[index - 1], draft[index]] = [draft[index], draft[index - 1]];
          renderRows();
          refreshValidation();
        });
        const down = row.createEl("button", { attr: { type: "button", title: "\u4E0B\u79FB", "aria-label": "\u4E0B\u79FB" } });
        (0, import_obsidian11.setIcon)(down, "chevron-down");
        down.disabled = index === draft.length - 1;
        down.addEventListener("click", () => {
          [draft[index], draft[index + 1]] = [draft[index + 1], draft[index]];
          renderRows();
          refreshValidation();
        });
      });
    };
    add.addEventListener("click", () => {
      draft.push(createCustomAnnotationTag(`custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`));
      renderRows();
      refreshValidation();
    });
    reset.addEventListener("click", () => {
      if (!window.confirm("\u6062\u590D\u9ED8\u8BA4\u6807\u7B7E\u540D\u79F0\u3001\u56FE\u6807\u548C\u987A\u5E8F\uFF1F\u81EA\u5B9A\u4E49\u6807\u7B7E\u4F1A\u4FDD\u7559\u3002")) {
        return;
      }
      const customTags = draft.filter((tag) => !tag.builtIn);
      const candidate = [...cloneDefaultAnnotationTags(), ...customTags];
      const validation = validateAnnotationTags(candidate);
      if (validation) {
        new import_obsidian11.Notice(`\u65E0\u6CD5\u6062\u590D\u9ED8\u8BA4\u6807\u7B7E\uFF1A${validation}`);
        return;
      }
      draft = candidate;
      renderRows();
      refreshValidation();
    });
    save.addEventListener("click", async () => {
      const validation = validateAnnotationTags(draft);
      if (validation) {
        new import_obsidian11.Notice(validation);
        refreshValidation();
        return;
      }
      this.plugin.settings.annotationTags = draft.map((tag) => ({ ...tag, name: normalizeTagLabel(tag.name) }));
      await this.plugin.saveSettings();
      new import_obsidian11.Notice("\u6279\u6CE8\u6807\u7B7E\u5DF2\u4FDD\u5B58");
      this.display();
    });
    renderRows();
    refreshValidation();
  }
  /** EPUB 阅读相关设置：统一排版 profile 与批注高亮样式。 */
  renderEpubSettings() {
    const { containerEl } = this;
    new import_obsidian11.Setting(containerEl).setName(`EPUB \u9605\u8BFB\uFF08\u5F53\u524D\u8BBE\u5907\uFF1A${this.plugin.getEpubReadingDeviceLabel()}\uFF09`).setHeading();
    const profile = this.getEpubProfile();
    new import_obsidian11.Setting(containerEl).setName("\u5B57\u4F53").setDesc("\u4EC5\u4F7F\u7528\u672C\u673A\u6216\u4E66\u7C4D\u5DF2\u6709\u5B57\u4F53\uFF0C\u4E0D\u4E0B\u8F7D\u5B57\u4F53\u6587\u4EF6\u3002").addDropdown((dropdown) => {
      dropdown.addOption("publisher", "\u8DDF\u968F\u4E66\u7C4D");
      dropdown.addOption("serif", "\u886C\u7EBF\u5B57\u4F53");
      dropdown.addOption("sans", "\u65E0\u886C\u7EBF\u5B57\u4F53");
      dropdown.addOption("kaiti", "\u6977\u4F53");
      dropdown.setValue(profile.fontFamily).onChange(async (value) => {
        await this.updateEpubProfile({ fontFamily: value });
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u542F\u7528\u672C\u673A\u5B57\u4F53").setDesc("\u4F7F\u7528\u5F53\u524D\u8BBE\u5907\u5DF2\u5B89\u88C5\u7684\u5B57\u4F53\uFF0C\u4E0D\u4E0B\u8F7D\u5B57\u4F53\u6587\u4EF6\uFF1B\u5B57\u4F53\u4E0D\u5B58\u5728\u65F6\u81EA\u52A8\u56DE\u9000\u3002").addToggle((toggle) => {
      toggle.setValue(profile.customFontEnabled === true).onChange(async (value) => {
        await this.updateEpubProfile({ customFontEnabled: value });
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u672C\u673A\u5B57\u4F53\u540D\u79F0").setDesc("\u4F8B\u5982 Microsoft YaHei\u3001LXGW WenKai\uFF1B\u53EA\u586B\u5199\u4E00\u4E2A\u540D\u79F0\uFF0C\u6700\u591A 128 \u4E2A\u5B57\u7B26\u3002").addText((text2) => {
      let latestValue = profile.customFontFamily ?? "";
      text2.setPlaceholder("Microsoft YaHei").setValue(latestValue).onChange((value) => {
        latestValue = value;
        this.scheduleCustomFontSave(latestValue);
      });
      text2.inputEl.addEventListener("blur", () => {
        this.clearCustomFontSaveTimer();
        void this.updateEpubProfile(normalizeEpubReadingProfile({
          ...this.getEpubProfile(),
          customFontFamily: latestValue
        }));
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u9605\u8BFB\u5B57\u53F7").setDesc("EPUB \u6B63\u6587\u57FA\u7840\u5B57\u53F7\uFF08px\uFF09\u3002").addSlider((slider) => {
      slider.setLimits(12, 28, 1).setValue(profile.fontSize).setDynamicTooltip().onChange(async (value) => {
        await this.updateEpubProfile({ fontSize: value });
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u884C\u8DDD").setDesc("\u6B63\u6587\u884C\u9AD8\u500D\u6570\uFF0C\u8303\u56F4 1.4 \u81F3 2.2\u3002").addSlider((slider) => {
      slider.setLimits(1.4, 2.2, 0.1).setValue(profile.lineHeight).setDynamicTooltip().onChange(async (value) => {
        await this.updateEpubProfile({ lineHeight: value });
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u6B63\u6587\u5BBD\u5EA6").setDesc("\u6B63\u6587\u6700\u5927\u5BBD\u5EA6\uFF08px\uFF09\uFF0C\u8303\u56F4 520 \u81F3 1000\u3002").addSlider((slider) => {
      slider.setLimits(520, 1e3, 10).setValue(profile.contentWidth).setDynamicTooltip().onChange(async (value) => {
        await this.updateEpubProfile({ contentWidth: value });
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u6B63\u6587\u5BF9\u9F50").addDropdown((dropdown) => {
      dropdown.addOption("start", "\u8DDF\u968F\u4E66\u7C4D");
      dropdown.addOption("justify", "\u4E24\u7AEF\u5BF9\u9F50");
      dropdown.setValue(profile.textAlign).onChange(async (value) => {
        await this.updateEpubProfile({ textAlign: value });
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u9605\u8BFB\u4E3B\u9898").setDesc("EPUB \u9605\u8BFB\u533A\u80CC\u666F\u4E0E\u6587\u5B57\u914D\u8272\u3002").addDropdown((dropdown) => {
      for (const theme of EPUB_READING_THEMES) {
        dropdown.addOption(theme.id, theme.label);
      }
      dropdown.setValue(profile.theme).onChange(async (value) => {
        await this.updateEpubProfile({ theme: value });
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u7535\u5B50\u58A8\u6C34\u6A21\u5F0F").setDesc("EPUB \u4F7F\u7528\u7EAF\u9ED1\u767D\u3001\u9AD8\u5BF9\u6BD4\u3001\u65E0\u52A8\u753B\u548C\u65E0\u9634\u5F71\u754C\u9762\uFF1B\u4E0D\u6539\u53D8 Obsidian \u5168\u5C40\u4E3B\u9898\u3002").addToggle((toggle) => {
      toggle.setValue(profile.einkMode === true).onChange(async (value) => {
        await this.updateEpubProfile({ einkMode: value });
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u7FFB\u9875\u6A21\u5F0F").setDesc("\u7FFB\u9875\u4E3A\u5206\u9875\u5E03\u5C40\uFF1B\u6EDA\u52A8\u4E3A\u8FDE\u7EED\u6EDA\u52A8\u9605\u8BFB\u3002").addDropdown((dropdown) => {
      dropdown.addOption("paginated", "\u7FFB\u9875");
      dropdown.addOption("scrolled", "\u6EDA\u52A8");
      dropdown.setValue(profile.flow).onChange(async (value) => {
        await this.updateEpubProfile({ flow: value });
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u6062\u590D\u5F53\u524D\u8BBE\u5907\u6392\u7248").setDesc("\u5220\u9664\u5F53\u524D\u8BBE\u5907\u7684\u672C\u673A\u8986\u76D6\u503C\uFF0C\u56DE\u5230\u540C\u6B65\u9ED8\u8BA4\u6392\u7248\u3002").addButton((button) => {
      button.setButtonText("\u6062\u590D\u9ED8\u8BA4").onClick(async () => {
        await this.plugin.resetEpubReadingProfile();
        new import_obsidian11.Notice("\u5DF2\u6062\u590D\u5F53\u524D\u8BBE\u5907\u7684 EPUB \u9ED8\u8BA4\u6392\u7248");
        this.display();
      });
    });
    new import_obsidian11.Setting(containerEl).setName("\u9AD8\u4EAE\u6837\u5F0F").setDesc("EPUB \u6587\u672C\u6807\u6CE8\u7684\u9ED8\u8BA4\u5448\u73B0\u6837\u5F0F\u3002").addDropdown((dropdown) => {
      for (const style2 of EPUB_HIGHLIGHT_STYLES) {
        dropdown.addOption(style2.id, style2.label);
      }
      dropdown.setValue(this.plugin.settings.epubHighlightStyle).onChange(async (value) => {
        this.plugin.settings.epubHighlightStyle = value;
        await this.plugin.saveSettings();
      });
    });
  }
  renderPdfSettings() {
    const { containerEl } = this;
    new import_obsidian11.Setting(containerEl).setName("PDF \u9605\u8BFB").setHeading();
    new import_obsidian11.Setting(containerEl).setName("\u8BB0\u5F55 PDF \u9605\u8BFB\u8FDB\u5EA6").setDesc("\u4FDD\u5B58\u5F53\u524D\u9875\u548C\u9605\u8BFB\u8FDB\u5EA6\uFF1B\u5173\u95ED\u540E\u4E0D\u4F1A\u5220\u9664\u5DF2\u6709\u8FDB\u5EA6\u3002").addToggle((toggle) => {
      toggle.setValue(this.plugin.settings.pdfProgressTracking).onChange(async (value) => {
        this.plugin.settings.pdfProgressTracking = value;
        await this.plugin.saveSettings();
        await this.plugin.refreshAnnotations();
      });
    });
  }
  getEpubProfile() {
    return this.plugin.getEpubReadingProfile();
  }
  async updateEpubProfile(patch) {
    await this.plugin.updateEpubReadingProfile({ ...this.getEpubProfile(), ...patch });
  }
  scheduleCustomFontSave(value) {
    this.clearCustomFontSaveTimer();
    this.customFontSaveTimer = window.setTimeout(() => {
      this.customFontSaveTimer = null;
      void this.updateEpubProfile({ customFontFamily: value });
    }, 300);
  }
  clearCustomFontSaveTimer() {
    if (this.customFontSaveTimer !== null) {
      window.clearTimeout(this.customFontSaveTimer);
      this.customFontSaveTimer = null;
    }
  }
};
var VaultFolderSuggest = class extends import_obsidian11.AbstractInputSuggest {
  constructor(app, input) {
    super(app, input);
    this.input = input;
  }
  getSuggestions(query) {
    const needle = query.trim().toLocaleLowerCase();
    return this.app.vault.getAllLoadedFiles().filter((file) => file instanceof import_obsidian11.TFolder && Boolean(file.path) && file.path.toLocaleLowerCase().includes(needle)).slice(0, 30);
  }
  renderSuggestion(folder, el) {
    el.setText(folder.path);
  }
  selectSuggestion(folder) {
    this.setValue(folder.path);
    this.input.dispatchEvent(new Event("input", { bubbles: true }));
    this.close();
  }
};

// src/storage/annotationStore.ts
var import_obsidian12 = require("obsidian");

// src/storage/documentMerge.ts
var ARRAY_FIELDS = [
  "highlights",
  "comments",
  "pdfHighlights",
  "pdfComments",
  "epubHighlights",
  "epubComments",
  "bookmarks",
  "canvasNodes"
];
var AnnotationConflict = class extends Error {
  constructor(id) {
    super("\u6279\u6CE8\u5DF2\u53D1\u751F\u51B2\u7A81\uFF0C\u8BF7\u6838\u5BF9\u540E\u91CD\u8BD5\uFF1A" + id);
  }
};
function anchorPatches(before, after) {
  const patches = new Map(before.map(({ id, anchor, orphaned }, i3) => [
    id,
    { anchor, orphaned, next: after[i3].anchor, flag: after[i3].orphaned }
  ]));
  return (item) => {
    const patch = patches.get(item.id);
    if (!patch || patch.orphaned !== item.orphaned || !documentsEqual(patch.anchor, item.anchor)) return item;
    return { ...item, anchor: patch.next, orphaned: patch.flag };
  };
}
function mergeAnnotationDocuments(base, intended, disk) {
  const merged = { ...disk };
  for (const field of ARRAY_FIELDS) {
    merged[field] = mergeIdArray(
      base[field],
      intended[field],
      disk[field]
    );
  }
  merged.filePath = intended.filePath || disk.filePath || base.filePath;
  merged.fileHash = intended.fileHash !== base.fileHash ? intended.fileHash : disk.fileHash || intended.fileHash;
  merged.lastModified = latestTimestamp(intended.lastModified, disk.lastModified, base.lastModified);
  if (!documentsEqual(intended.epubProgress, base.epubProgress)) {
    merged.epubProgress = latestProgress(intended.epubProgress, disk.epubProgress);
  } else {
    merged.epubProgress = disk.epubProgress;
  }
  if (!documentsEqual(intended.pdfProgress, base.pdfProgress)) {
    merged.pdfProgress = latestProgress(intended.pdfProgress, disk.pdfProgress);
  } else {
    merged.pdfProgress = disk.pdfProgress;
  }
  if (!documentsEqual(intended.canvasBinding, base.canvasBinding)) {
    merged.canvasBinding = intended.canvasBinding;
  } else {
    merged.canvasBinding = disk.canvasBinding;
  }
  if (!documentsEqual(intended.readingNoteBinding, base.readingNoteBinding)) {
    merged.readingNoteBinding = !documentsEqual(disk.readingNoteBinding, base.readingNoteBinding) ? disk.readingNoteBinding : intended.readingNoteBinding;
  } else {
    merged.readingNoteBinding = disk.readingNoteBinding;
  }
  return merged;
}
function mergeEdit(before, edited, current) {
  if (before.id !== edited.id || !current.some((item) => item.id === before.id)) throw new AnnotationConflict(before.id);
  const merged = mergeIdArray([before], [edited], current.filter((item) => item.id === before.id));
  return current.map((item) => item.id === before.id ? merged[0] : item);
}
function mergeIdArray(base, intended, disk) {
  const baseById = new Map(base.map((item) => [item.id, item]));
  const intendedById = new Map(intended.map((item) => [item.id, item]));
  const diskById = new Map(disk.map((item) => [item.id, item]));
  if (baseById.size !== base.length || intendedById.size !== intended.length || diskById.size !== disk.length) {
    throw new AnnotationConflict("\u91CD\u590D ID");
  }
  const result = new Map(diskById);
  for (const [id, original] of baseById) {
    if (intendedById.has(id)) continue;
    if (diskById.has(id) && !documentsEqual(original, diskById.get(id))) throw new AnnotationConflict(id);
    result.delete(id);
  }
  for (const [id, item] of intendedById) {
    const original = baseById.get(id);
    const remote = diskById.get(id);
    if (documentsEqual(item, original) || documentsEqual(item, remote)) continue;
    if (documentsEqual(original, remote)) {
      result.set(id, item);
      continue;
    }
    if (!original || !remote) throw new AnnotationConflict(id);
    const merged = { ...remote };
    for (const key of /* @__PURE__ */ new Set([...Object.keys(original), ...Object.keys(item)])) {
      if (documentsEqual(item[key], original[key])) continue;
      if (!documentsEqual(remote[key], original[key]) && !documentsEqual(remote[key], item[key])) {
        if (key === "updatedAt") {
          Object.assign(merged, { updatedAt: latestTimestamp(String(item[key]), String(remote[key])) });
          continue;
        }
        throw new AnnotationConflict(id);
      }
      if (key in item) merged[key] = item[key];
      else delete merged[key];
    }
    result.set(id, merged);
  }
  const orderedIds = /* @__PURE__ */ new Set();
  for (const item of intended) {
    if (result.has(item.id)) orderedIds.add(item.id);
  }
  for (const item of disk) {
    if (result.has(item.id)) orderedIds.add(item.id);
  }
  return Array.from(orderedIds, (id) => result.get(id));
}
function latestProgress(intended, disk) {
  if (!intended) return disk;
  if (!disk) return intended;
  return timestampValue(intended.lastRead) >= timestampValue(disk.lastRead) ? intended : disk;
}
function latestTimestamp(...values) {
  return values.reduce((latest, value) => {
    if (!value) return latest;
    return timestampValue(value) >= timestampValue(latest) ? value : latest;
  }, "");
}
function timestampValue(value) {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
function documentsEqual(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const a3 = left, b3 = right;
  for (const key in a3) {
    if (Object.prototype.hasOwnProperty.call(a3, key) && !documentsEqual(a3[key], b3[key])) return false;
  }
  for (const key in b3) {
    if (Object.prototype.hasOwnProperty.call(b3, key) && b3[key] !== void 0 && !Object.prototype.hasOwnProperty.call(a3, key)) return false;
  }
  return true;
}

// src/storage/annotationDeletion.ts
var fields = {
  md: ["highlights", "comments"],
  pdf: ["pdfHighlights", "pdfComments"],
  epub: ["epubHighlights", "epubComments"]
};
function conflict() {
  throw new AnnotationConflict("\u5220\u9664\u76EE\u6807\u6216\u5173\u8054\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u6838\u5BF9");
}
function members(doc) {
  const rows = /* @__PURE__ */ new Map();
  for (const field of Object.values(fields).flat()) {
    if (!Array.isArray(doc[field])) conflict();
    for (const entry of doc[field]) {
      if (typeof entry?.id !== "string" || !entry.id.trim() || rows.has(entry.id)) conflict();
      rows.set(entry.id, { field, entry });
    }
  }
  return rows;
}
function inspect(rows, mode, h3, n3) {
  const [highlights, comments] = fields[mode];
  const get = (id, field) => {
    if (id === null) return null;
    const row = rows.get(id);
    if (!row || row.field !== field) conflict();
    return row.entry;
  };
  const note = get(n3, comments);
  if (note?.highlightId != null && h3 !== null && note.highlightId !== h3) conflict();
  const parent = get(h3 ?? note?.highlightId ?? null, highlights);
  if (!parent && !note) conflict();
  const children = [];
  if (parent) {
    for (const { entry, field } of rows.values()) {
      if (entry.highlightId !== parent.id) continue;
      if (field !== comments) conflict();
      children.push(entry);
    }
  }
  const scopes = [];
  if (h3 !== null && !children.length) scopes.push("highlight");
  if (note) scopes.push("note");
  if (h3 !== null && note?.highlightId === h3 && children.length === 1) scopes.unshift("pair");
  return { snapshot: JSON.stringify([parent, note, children]), scopes };
}
function deletionChoices(doc, mode, highlight, note) {
  const { snapshot, scopes } = inspect(members(doc), mode, highlight, note);
  return scopes.map((scope) => ({ path: doc.filePath, mode, highlight, note, scope, snapshot }));
}
function singleDeletion(doc, id) {
  const row = members(doc).get(id);
  for (const mode of Object.keys(fields)) {
    const [highlight, note] = fields[mode];
    if (row?.field === highlight || row?.field === note) {
      return deletionChoices(doc, mode, row.field === highlight ? id : null, row.field === note ? id : null)[0] ?? conflict();
    }
  }
  return conflict();
}
function applyDeletion(doc, intent) {
  const { path, mode, highlight, note, scope, snapshot } = intent;
  const current = inspect(members(doc), mode, highlight, note);
  if (path !== doc.filePath || snapshot !== current.snapshot || !current.scopes.includes(scope)) conflict();
  const [highlights, comments] = fields[mode];
  return {
    ...doc,
    ...scope !== "note" && { [highlights]: doc[highlights].filter((item) => item.id !== highlight) },
    ...scope !== "highlight" && { [comments]: doc[comments].filter((item) => item.id !== note) },
    lastModified: (/* @__PURE__ */ new Date()).toISOString()
  };
}

// src/storage/sidecarValidation.ts
var text = (v3) => typeof v3 === "string" && v3.trim().length > 0;
var offset = (v3) => Number.isSafeInteger(v3) && v3 >= 0;
var page = (v3) => offset(v3) && v3 > 0;
function requireValid(ok) {
  if (!ok) throw new Error("\u6279\u6CE8\u6570\u636E\u7ED3\u6784\u5F02\u5E38");
}
function records(items, validate) {
  if (items === void 0) return;
  requireValid(Array.isArray(items));
  const ids = /* @__PURE__ */ new Set();
  for (const item of items) {
    requireValid(text(item?.id) && !ids.has(item.id));
    ids.add(item.id);
    validate(item);
  }
}
function validateSidecar(doc) {
  requireValid(doc && !Array.isArray(doc) && text(doc.filePath));
  requireValid(doc.highlights !== void 0 || doc.comments !== void 0 || doc.pdfHighlights !== void 0 || doc.epubHighlights !== void 0 || doc.pdfComments !== void 0 || doc.epubComments !== void 0 || doc.pdfProgress || doc.epubProgress || doc.bookmarks !== void 0 || doc.canvasNodes !== void 0 || doc.readingNoteBinding);
  const markdown = ({ anchor: a3 }) => {
    requireValid(a3 && offset(a3.startOffset) && offset(a3.endOffset) && a3.endOffset >= a3.startOffset && typeof a3.selectedText === "string" && typeof a3.prefix === "string" && typeof a3.suffix === "string");
  };
  const pdf = ({ anchor: a3 }) => {
    requireValid(a3 && page(a3.pageNumber) && typeof a3.selectedText === "string" && Array.isArray(a3.rects));
    for (const rect of a3.rects) {
      requireValid(rect && page(rect.pageNumber) && [rect.left, rect.top, rect.width, rect.height].every(Number.isFinite) && rect.width >= 0 && rect.height >= 0);
    }
    const r3 = a3.textRange;
    if (r3 !== void 0) requireValid(r3 && [r3.beginIndex, r3.beginOffset, r3.endIndex, r3.endOffset].every(offset));
  };
  const epub = ({ anchor: a3 }) => requireValid(a3 && text(a3.cfiRange) && typeof a3.selectedText === "string");
  records(doc.highlights, markdown);
  records(doc.pdfHighlights, pdf);
  records(doc.epubHighlights, epub);
  records(doc.comments, (n3) => {
    markdown(n3);
    requireValid(typeof n3.content === "string");
  });
  records(doc.pdfComments, (n3) => {
    pdf(n3);
    requireValid(typeof n3.content === "string");
  });
  records(doc.epubComments, (n3) => {
    epub(n3);
    requireValid(typeof n3.note === "string");
  });
  for (const notes of [doc.comments, doc.pdfComments, doc.epubComments]) {
    for (const n3 of notes ?? []) records(n3.replies, (r3) => requireValid(typeof r3.content === "string"));
  }
  records(doc.bookmarks, () => void 0);
  if (doc.canvasNodes !== void 0) requireValid(Array.isArray(doc.canvasNodes));
  for (const p4 of [doc.pdfProgress, doc.epubProgress]) {
    if (p4 !== void 0) requireValid(p4 && Number.isFinite(p4.percent) && p4.percent >= 0 && p4.percent <= 1);
  }
  const p3 = doc.pdfProgress;
  if (p3) requireValid(page(p3.pageNumber) && page(p3.totalPages) && p3.pageNumber <= p3.totalPages);
  const e3 = doc.epubProgress;
  if (e3) requireValid((e3.cfi === void 0 || typeof e3.cfi === "string") && (e3.readingTimeSeconds === void 0 || Number.isFinite(e3.readingTimeSeconds) && e3.readingTimeSeconds >= 0));
  const b3 = doc.readingNoteBinding;
  if (b3 !== void 0) requireValid(b3 && text(b3.notePath) && /\.md$/i.test(b3.notePath) && !/(^|[\\/])\.\.([\\/]|$)|^([\\/]|[a-z]:)/i.test(b3.notePath) && (b3.schemaVersion === void 0 || b3.schemaVersion === 1));
}

// src/storage/annotationStore.ts
var STORE_DIR = ".obsidian-annotations";
var INDEX_PATH = (0, import_obsidian12.normalizePath)(`${STORE_DIR}/index.json`);
var INDEX_BACKUP_PATH = (0, import_obsidian12.normalizePath)(`${INDEX_PATH}.bak`);
var MAX_LEGACY_SIDECAR_NAME_LENGTH = 180;
var MAX_COMPACT_SIDECAR_PREFIX_LENGTH = 96;
var EXPORT_MARKER = /^<!-- yh-inklight:export:v1 ([a-f0-9]{64}) ([a-f0-9]{64})( custom)? -->\r?\n/;
var AnnotationStoreReadError = class extends Error {
  constructor(path, originalError) {
    super(`Failed to read annotation sidecar JSON: ${path}`);
    this.path = path;
    this.originalError = originalError;
    this.name = "AnnotationStoreReadError";
  }
};
var AnnotationStoreWriteError = class extends Error {
  constructor(path, originalError) {
    super(`Failed to write annotation sidecar JSON: ${path}`);
    this.path = path;
    this.originalError = originalError;
    this.name = "AnnotationStoreWriteError";
  }
};
var AnnotationStore = class {
  constructor(app, getAnnotationTags = () => [], local = null, vaultKey = "") {
    this.app = app;
    this.getAnnotationTags = getAnnotationTags;
    this.local = local;
    this.unverified = /* @__PURE__ */ new Map();
    this.documents = /* @__PURE__ */ new Map();
    this.costs = /* @__PURE__ */ new Map();
    this.stamps = /* @__PURE__ */ new Map();
    this.listeners = /* @__PURE__ */ new Set();
    this.documentWrites = /* @__PURE__ */ new Map();
    this.indexWriteTail = Promise.resolve();
    this.index = EMPTY_INDEX;
    this.indexLocked = false;
    this.invalidPaths = /* @__PURE__ */ new Set();
    this.skippedSources = 0;
    this.changeVersion = 0;
    this.revisions = /* @__PURE__ */ new WeakMap();
    this.annotationChangeListener = null;
    this.relocationSession = 0;
    this.recoveryKey = "yh-inklight:pending-deletions:" + vaultKey;
    try {
      const saved = JSON.parse(local?.getItem(this.recoveryKey) ?? "null");
      if (Array.isArray(saved)) {
        for (const item of saved) {
          if (!Array.isArray(item) || typeof item[0] !== "string") continue;
          const pending2 = item[1];
          if (typeof pending2?.source === "string" && typeof pending2.before === "string" && typeof pending2.after === "string") {
            const { source, before, after } = pending2;
            this.unverified.set(item[0], { source, before, after });
          }
        }
      }
    } catch {
      new import_obsidian12.Notice("\u672C\u673A\u6838\u5BF9\u8BB0\u5F55\u4E0D\u53EF\u7528\uFF0C\u5982\u6709\u672A\u786E\u8BA4\u7684\u5220\u9664\u8BF7\u5148\u6838\u5BF9\u5907\u4EFD\u3002");
    }
  }
  get version() {
    return this.changeVersion;
  }
  setAnnotationChangeListener(listener) {
    this.annotationChangeListener = listener;
  }
  async initialize() {
    await this.ensureStoreDir();
    this.indexLocked = false;
    try {
      await this.enqueueIndexWrite(() => this.reconcileIndex());
    } catch (error) {
      this.indexLocked = true;
      new import_obsidian12.Notice("\u7D22\u5F15\u65E0\u6CD5\u6062\u590D\uFF0C\u5DF2\u6682\u505C\u7D22\u5F15\u5199\u5165\u3002\u8BF7\u4FDD\u7559\u6279\u6CE8\u548C\u5907\u4EFD\uFF0C\u68C0\u67E5\u6743\u9650\u540E\u91CD\u542F\u3002", 1e4);
      console.error("yh-inklight: index recovery stopped", error);
    }
  }
  onSummaryChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  forget(path) {
    this.documents.delete(path);
    this.costs.delete(path);
    this.stamps.delete(path);
  }
  remember(path, doc, stamp) {
    this.forget(path);
    this.documents.set(path, doc);
    this.stamps.set(path, stamp);
    const cost = JSON.stringify(doc).length * 2;
    this.costs.set(path, cost);
    let bytes = Array.from(this.costs.values()).reduce((sum, v3) => sum + v3, 0);
    if (this.documents.size <= 64 && bytes <= 16 * 1024 * 1024) return;
    const open = /* @__PURE__ */ new Set();
    this.app.workspace?.iterateAllLeaves?.((leaf) => {
      const view = leaf.view;
      if (view.file) open.add(view.file.path);
    });
    for (const [key, size] of this.costs) {
      if (this.documents.size <= 64 && bytes <= 16 * 1024 * 1024) break;
      const sidecar = this.toSidecarPath(key);
      if (key === path || open.has(key) || this.documentWrites.has(sidecar) || this.unverified.has(sidecar)) continue;
      this.forget(key);
      bytes -= size;
    }
  }
  async stamp(path) {
    const stat = await this.app.vault.adapter.stat?.(this.toSidecarPath(path)).catch(() => null);
    return stat ? stat.mtime + ":" + stat.size : "";
  }
  async summaryEntry(doc, path) {
    const stat = await this.app.vault.adapter.stat?.(path);
    return { ...this.toIndexEntry(doc, path), summary: {
      mtime: stat?.mtime ?? 0,
      size: stat?.size ?? 0,
      notePath: doc.readingNoteBinding?.notePath,
      epubProgress: doc.epubProgress,
      pdfProgress: doc.pdfProgress
    } };
  }
  async getReadingSummary(file) {
    const path = file.path;
    const row = this.index.files[path];
    const stamp = await this.stamp(path);
    if (row?.summary && stamp && stamp === row.summary.mtime + ":" + row.summary.size) return row.summary;
    if (!row && !stamp && !await this.app.vault.adapter.exists(this.toSidecarPath(path))) return void 0;
    const doc = await this.getExistingDocument(file);
    if (!doc || path !== file.path) return void 0;
    const next = await this.summaryEntry(doc, this.toSidecarPath(path));
    if (this.index.files[path] === row && stamp === next.summary.mtime + ":" + next.summary.size) {
      this.index = { ...this.index, files: { ...this.index.files, [path]: next } };
    }
    return next.summary;
  }
  async getBoundDocuments(note) {
    const result = [];
    for (const path of Object.keys(this.index.files)) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (!(file instanceof import_obsidian12.TFile) || file.extension === "md") continue;
      try {
        const target = (await this.getReadingSummary(file))?.notePath;
        if (target === note || target?.startsWith(note + "/")) {
          const doc = await this.getExistingDocument(file);
          if (doc) result.push(doc);
        }
      } catch {
        new import_obsidian12.Notice("\u65E0\u6CD5\u6838\u5BF9\u9605\u8BFB\u7B14\u8BB0\u7ED1\u5B9A\uFF1A" + path);
      }
    }
    return result;
  }
  getCachedDocument(filePath) {
    return this.documents.get(this.toCacheKey(filePath)) ?? null;
  }
  async getExistingDocument(file) {
    const path = file.path;
    const sidecar = this.toSidecarPath(path);
    await this.documentWrites.get(sidecar);
    if (this.unverified.has(sidecar)) await this.getDocument(file);
    if (!await this.app.vault.adapter.exists(sidecar)) return null;
    return this.getFreshDocument(file);
  }
  // Diagnostics deliberately bypass getDocument, which may hash an unopened book.
  async *inspectAnnotations(signal, loaded) {
    if (signal.aborted) return;
    const index = await this.app.vault.adapter.exists(INDEX_PATH) ? await this.readExistingJson(INDEX_PATH) : this.index;
    if (!isAnnotationIndex(index)) throw new Error("\u7D22\u5F15\u683C\u5F0F\u5F02\u5E38");
    const paths = Object.keys(index.files);
    for (const path of this.invalidPaths) paths.push(path);
    for (let i3 = 0; i3 < paths.length; i3++) {
      if (signal.aborted) return;
      const path = paths[i3];
      const issues = [];
      const exists = this.app.vault.getAbstractFileByPath(path) instanceof import_obsidian12.TFile;
      if (!exists) issues.push({ reason: "\u6765\u6E90\u7F3A\u5931", excerpt: "\u8BF7\u6838\u5BF9\u6765\u6E90\u6587\u4EF6\u8DEF\u5F84" });
      try {
        const raw = await this.readExistingJson(this.toSidecarPath(path));
        if (raw.filePath !== path) throw new Error("\u6765\u6E90\u4E0D\u5339\u914D");
        validateSidecar(raw);
        const doc = this.normalizeDocument(raw, path);
        const marks = [
          ...doc.highlights,
          ...doc.comments,
          ...doc.pdfHighlights,
          ...doc.pdfComments,
          ...doc.epubHighlights,
          ...doc.epubComments
        ];
        for (const mark of marks) {
          if (mark.orphaned) issues.push({ reason: "\u5DF2\u6807\u8BB0\u5931\u8054", id: mark.id, excerpt: mark.anchor.selectedText.slice(0, 160) });
        }
        if (exists && marks.some((m3) => !m3.orphaned)) {
          issues.push({
            reason: loaded.has(path) ? "\u951A\u70B9\u5C1A\u672A\u9A8C\u8BC1" : "\u6765\u6E90\u6682\u672A\u52A0\u8F7D",
            excerpt: "\u672A\u91CD\u65B0\u6838\u5BF9\u6B63\u6587 \xB7 " + marks.filter((m3) => !m3.orphaned).length + " \u6761"
          });
        }
        const notePath = doc.readingNoteBinding?.notePath;
        if (notePath && !signal.aborted) {
          const note = this.app.vault.getAbstractFileByPath(notePath);
          if (!(note instanceof import_obsidian12.TFile) || note.extension !== "md") {
            issues.push({ reason: "\u7ED1\u5B9A\u7B14\u8BB0\u7F3A\u5931", excerpt: notePath });
          } else {
            try {
              assertReadingNoteIdentity(await this.app.vault.read(note), path);
            } catch {
              issues.push({ reason: "\u7B14\u8BB0\u6765\u6E90\u6216\u53D7\u7BA1\u533A\u5F02\u5E38", excerpt: notePath });
            }
          }
        }
      } catch {
        issues.push({ reason: "\u6279\u6CE8\u6587\u4EF6\u7F3A\u5931\u6216\u5F02\u5E38", excerpt: "\u68C0\u67E5 sidecar \u548C\u5907\u4EFD" });
      }
      if (signal.aborted) return;
      yield { path, issues, completed: i3 + 1, total: paths.length };
      if ((i3 + 1) % 10 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  async getIndexedDocuments(cancelled = () => false) {
    const documents = [];
    const filePaths = Object.keys(this.index.files).sort((left, right) => left.localeCompare(right));
    let skipped = this.invalidPaths.size;
    let processed = 0;
    for (const filePath of filePaths) {
      if (cancelled()) return [];
      if (++processed % 32 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
      const file = this.app.vault.getAbstractFileByPath(filePath);
      if (!(file instanceof import_obsidian12.TFile)) {
        skipped++;
        continue;
      }
      try {
        const document2 = await this.getExistingDocument(file);
        if (!document2) {
          skipped++;
          continue;
        }
        documents.push(document2);
      } catch {
        skipped++;
      }
    }
    this.skippedSources = skipped;
    if (skipped || this.indexLocked) new import_obsidian12.Notice(this.indexLocked ? "\u7D22\u5F15\u4E0D\u53EF\u7528\uFF0C\u5168\u5E93\u7ED3\u679C\u53EF\u80FD\u4E0D\u5B8C\u6574\u3002" : "\u5168\u5E93\u67E5\u8BE2\u5DF2\u8DF3\u8FC7 " + skipped + " \u4E2A\u5F02\u5E38\u6216\u7F3A\u5931\u7684\u6765\u6E90\u3002");
    return documents;
  }
  async getDocument(file) {
    const filePath = this.normalizeVaultPath(file.path);
    const sidecar = this.toSidecarPath(filePath);
    await this.documentWrites.get(sidecar);
    if (this.unverified.has(sidecar)) await this.enqueueDocument(filePath, () => this.checkDelete(sidecar), filePath, true);
    if (file.path !== filePath) return this.getDocument(file);
    const cacheKey = this.toCacheKey(filePath);
    const stamp = await this.stamp(filePath);
    const cached = this.documents.get(cacheKey);
    if (cached && this.stamps.get(cacheKey) === stamp) return cached;
    if (cached) {
      this.forget(cacheKey);
      this.changeVersion++;
    }
    const document2 = await this.readDocumentFromDisk(file);
    if (file.path !== filePath || this.documentWrites.has(this.toSidecarPath(filePath))) return this.getDocument(file);
    const committed = this.documents.get(cacheKey);
    if (committed) return committed;
    this.remember(cacheKey, document2, stamp);
    return document2;
  }
  async getFreshDocument(file) {
    await this.documentWrites.get(this.toSidecarPath(file.path));
    return this.readDocumentFromDisk(file);
  }
  async repairAnchors(file, change, source, valid) {
    await this.enqueueDocument(change.path, async () => {
      const vault = this.app.vault;
      const adapter = vault.adapter;
      const path = this.toSidecarPath(change.path);
      const check = () => {
        if (file.extension !== "md" || file.path !== change.path || vault.getAbstractFileByPath(change.path) !== file || !valid())
          throw new Error("\u6765\u6E90\u6216\u7F16\u8F91\u5185\u5BB9\u5DF2\u53D8\u5316\uFF0C\u64CD\u4F5C\u5DF2\u505C\u6B62");
      };
      check();
      const raw = await adapter.read(path);
      const disk = JSON.parse(raw);
      validateSidecar(disk);
      const next = applyRepair(disk, change);
      if ((await vault.read(file)).replace(/\r\n?/g, "\n") !== source) throw new Error("\u539F\u6587\u5DF2\u53D8\u5316\uFF0C\u8BF7\u4FDD\u5B58\u540E\u91CD\u8BD5");
      check();
      const backup = this.toBackupPath(path);
      await adapter.write(backup, raw);
      if (await adapter.read(backup) !== raw) throw new Error("\u5907\u4EFD\u6821\u9A8C\u5931\u8D25");
      const mtime = file.stat.mtime;
      if ((await vault.read(file)).replace(/\r\n?/g, "\n") !== source) throw new Error("\u539F\u6587\u5DF2\u53D8\u5316");
      const content = JSON.stringify(next, null, 2);
      await adapter.process(path, (latest) => {
        check();
        if (latest !== raw || file.stat.mtime !== mtime) throw new Error("\u6587\u4EF6\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4");
        return content;
      });
      this.forget(this.toCacheKey(file.path));
      if (await adapter.read(path) !== content) throw new Error("\u5199\u5165\u540E\u5185\u5BB9\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u68C0\u67E5");
      this.changeVersion++;
      this.remember(this.toCacheKey(file.path), this.normalizeDocument(next, file.path), await this.stamp(file.path));
    });
  }
  invalidateRelocation(file) {
    this.revisions.set(file, (this.revisions.get(file) ?? 0) + 1);
  }
  cancelRelocations() {
    this.relocationSession++;
  }
  async relocateMarkdown(file) {
    const session = this.relocationSession;
    const path = file.path;
    const revision = file.stat?.mtime;
    const generation = (this.revisions.get(file) ?? 0) + 1;
    this.revisions.set(file, generation);
    const valid = () => this.relocationSession === session && this.revisions.get(file) === generation && file.stat?.mtime === revision && file.path === path && this.app.vault.getAbstractFileByPath(path) === file;
    const snapshot = await this.getExistingDocument(file);
    if (!valid() || !snapshot || !snapshot.highlights.length && !snapshot.comments.length) return false;
    const source = await this.app.vault.cachedRead(file);
    if (!valid()) return false;
    const fileHash = await this.hashString(source);
    if (!valid()) return false;
    const moved = await relocateDocumentAnchors(source, snapshot, valid);
    if (!moved || !valid()) return false;
    const highlight = anchorPatches(snapshot.highlights, moved.highlights);
    const comment = anchorPatches(snapshot.comments, moved.comments);
    return this.enqueueDocument(path, async () => {
      const result = await this.commitChanges(file, (disk) => ({
        ...disk,
        fileHash,
        lastModified: (/* @__PURE__ */ new Date()).toISOString(),
        highlights: disk.highlights.map(highlight),
        comments: disk.comments.map(comment)
      }), valid);
      return !!result;
    });
  }
  async mutateDocument(file, updater, sourceValid) {
    const path = file.path;
    return this.enqueueDocument(path, async () => {
      const valid = () => file.path === path && this.app.vault.getAbstractFileByPath(path) === file && (sourceValid?.() ?? true);
      if (!valid()) throw new Error("\u6765\u6E90\u5DF2\u6539\u540D\uFF0C\u8BF7\u91CD\u8BD5");
      const base = this.documents.get(this.toCacheKey(path)) ?? await this.readDocumentFromDisk(file);
      let intended;
      try {
        intended = this.normalizeDocument(updater(cloneDocument(base)), path);
      } catch (error) {
        if (error instanceof AnnotationConflict) new import_obsidian12.Notice(error.message);
        throw error;
      }
      const result = await this.commitChanges(file, (disk) => mergeAnnotationDocuments(base, intended, disk), valid);
      if (!result) throw new Error("\u6765\u6E90\u5DF2\u6539\u540D\uFF0C\u8BF7\u91CD\u8BD5");
      return result;
    });
  }
  async findAnnotationTarget(filePath, annotationId) {
    const file = this.app.vault.getAbstractFileByPath(this.normalizeVaultPath(filePath));
    if (!(file instanceof import_obsidian12.TFile)) {
      return null;
    }
    return this.findTargetInDocument(file.path, await this.getDocument(file), annotationId);
  }
  async findAnnotationTargets(annotationId) {
    const results = [];
    for (const filePath of Object.keys(this.index.files)) {
      const file = this.app.vault.getAbstractFileByPath(filePath);
      if (!(file instanceof import_obsidian12.TFile)) {
        continue;
      }
      let doc;
      try {
        doc = await this.getFreshDocument(file);
      } catch {
        continue;
      }
      const target = this.findTargetInDocument(file.path, doc, annotationId);
      if (target) {
        results.push(target);
      }
    }
    return results;
  }
  async commitChanges(file, derive, valid, deleting = false) {
    const path = file.path;
    const key = this.toCacheKey(path);
    const adapter = this.app.vault.adapter;
    const sidecar = this.toSidecarPath(path);
    const changed = new Error("\u5199\u5165\u671F\u95F4\u6279\u6CE8\u5DF2\u53D8\u5316");
    let submitted;
    try {
      await this.ensureStoreDir();
      for (let attempt = 0; attempt < 3; attempt++) {
        if (!valid()) return null;
        const { raw, disk } = await this.readSnapshot(file);
        if (!valid()) return null;
        const next = this.normalizeDocument(derive(disk), path);
        if (!next.fileHash && file.extension === "md" && (next.highlights.length || next.comments.length)) {
          next.fileHash = await this.hashFile(file);
          if (!valid()) return null;
        }
        validateSidecar(next);
        const content = JSON.stringify(next, null, 2);
        if (raw === null) {
          if (await adapter.exists(sidecar)) continue;
          if (!valid()) return null;
          await adapter.write(sidecar, content);
        } else {
          const backup = this.toBackupPath(sidecar);
          await adapter.write(backup, raw);
          if (await adapter.read(backup) !== raw) throw new Error("\u5907\u4EFD\u6821\u9A8C\u5931\u8D25");
          try {
            await adapter.process(sidecar, (latest) => {
              if (!valid() || latest !== raw) throw changed;
              if (deleting) submitted = { before: raw, after: content };
              return content;
            });
          } catch (error) {
            if (error === changed && !submitted) continue;
            throw error;
          }
        }
        this.verifyPersistedDocument(next, await this.readExistingJson(sidecar), sidecar);
        submitted = void 0;
        await this.publishDocument(file, disk, next, sidecar);
        return next;
      }
      if (!valid()) return null;
      throw changed;
    } catch (error) {
      this.forget(key);
      if (submitted) {
        const pending2 = { source: path, before: await this.hashString(submitted.before), after: await this.hashString(submitted.after) };
        this.unverified.set(sidecar, pending2);
        new import_obsidian12.Notice("\u5220\u9664\u7ED3\u679C\u5F85\u6838\u5BF9\uFF0C\u8BF7\u52FF\u91CD\u590D\u5220\u9664\u3002\u8BF7\u4FDD\u7559 .bak\uFF0C\u68C0\u67E5\u540C\u6B65\u540E\u5237\u65B0\u6279\u6CE8\u3002", 8e3);
        this.persistPendingDeletes();
        throw new AnnotationStoreWriteError(sidecar, error);
      }
      if (error instanceof AnnotationStoreReadError) throw error;
      if (error instanceof AnnotationConflict || error === changed) {
        new import_obsidian12.Notice("\u6279\u6CE8\u5B58\u5728\u5E76\u53D1\u66F4\u6539\uFF0C\u5DF2\u505C\u6B62\u5199\u5165\u3002\u8BF7\u4FDD\u7559\u672C\u5730\u5185\u5BB9\uFF0C\u91CD\u65B0\u6253\u5F00\u5E76\u6838\u5BF9\u540E\u91CD\u8BD5\u3002");
        throw error;
      }
      new import_obsidian12.Notice(deleting ? "\u5220\u9664\u672A\u5199\u5165\uFF0C\u8BF7\u68C0\u67E5\u5907\u4EFD\u53CA\u5199\u5165\u6743\u9650\u3002" : `\u65E0\u6CD5\u786E\u8BA4\u6279\u6CE8\u5DF2\u4FDD\u5B58\uFF0C\u8BF7\u68C0\u67E5\u5199\u5165\u6743\u9650\u6216\u540C\u6B65\u72B6\u6001\uFF1A${sidecar}`);
      throw new AnnotationStoreWriteError(sidecar, error);
    }
  }
  // A failed process/readback can still mean the replacement reached disk.
  // Persist only fingerprints, not excerpts. Never replay an uncertain delete.
  persistPendingDeletes() {
    try {
      if (!this.local) throw new Error("\u672C\u673A\u5B58\u50A8\u4E0D\u53EF\u7528");
      if (this.unverified.size) this.local.setItem(this.recoveryKey, JSON.stringify(Array.from(this.unverified)));
      else this.local.removeItem(this.recoveryKey);
    } catch {
      new import_obsidian12.Notice("\u672C\u673A\u65E0\u6CD5\u8BB0\u5F55\u6838\u5BF9\u72B6\u6001\uFF0C\u8BF7\u4FDD\u7559\u6279\u6CE8\u548C\u5907\u4EFD\uFF0C\u5728\u9000\u51FA\u524D\u5B8C\u6210\u6838\u5BF9\u3002");
    }
  }
  async checkDelete(sidecar) {
    const pending2 = this.unverified.get(sidecar);
    if (!pending2) return;
    try {
      const adapter = this.app.vault.adapter;
      const raw = await adapter.read(sidecar);
      const backup = await adapter.read(this.toBackupPath(sidecar));
      const file = this.app.vault.getAbstractFileByPath(pending2.source);
      if (!(file instanceof import_obsidian12.TFile) || this.toSidecarPath(file.path) !== sidecar || await this.hashString(backup) !== pending2.before) throw new Error("\u6765\u6E90\u6216\u5907\u4EFD\u53D8\u5316");
      const before = JSON.parse(backup);
      this.assertOwner(before, file.path);
      if (raw !== backup) {
        if (await this.hashString(raw) !== pending2.after) throw new Error("\u5220\u9664\u7ED3\u679C\u4E0D\u5339\u914D");
        const after = JSON.parse(raw);
        this.assertOwner(after, file.path);
        await this.publishDocument(file, before, after, sidecar);
      }
      this.unverified.delete(sidecar);
      this.persistPendingDeletes();
      new import_obsidian12.Notice(raw === backup ? "\u5DF2\u6838\u5BF9\uFF1A\u5220\u9664\u672A\u5199\u5165\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002" : "\u5DF2\u6838\u5BF9\uFF1A\u5220\u9664\u5DF2\u5199\u5165\uFF0C\u65E0\u9700\u91CD\u590D\u5220\u9664\u3002");
    } catch (error) {
      new import_obsidian12.Notice("\u5220\u9664\u7ED3\u679C\u4ECD\u5F85\u6838\u5BF9\uFF0C\u5DF2\u6682\u505C\u8BE5\u6587\u4EF6\u7684\u5199\u5165\u3002\u8BF7\u4FDD\u7559\u6279\u6CE8\u6587\u4EF6\u4E0E .bak \u5E76\u68C0\u67E5\u540C\u6B65\u72B6\u6001\u3002");
      throw new AnnotationStoreWriteError(sidecar, error);
    }
  }
  async publishDocument(file, disk, next, sidecar) {
    this.remember(this.toCacheKey(next.filePath), next, await this.stamp(next.filePath));
    this.changeVersion++;
    await this.indexCommittedDocument(next, sidecar);
    for (const listener of this.listeners) {
      try {
        listener(file);
      } catch (error) {
        console.warn("yh-inklight: library refresh failed", error);
      }
    }
    if (this.annotationChangeListener && readingAnnotationsChanged(disk, next)) {
      try {
        this.annotationChangeListener(file);
      } catch (error) {
        console.error("yh-inklight: failed to schedule reading note sync", error);
        new import_obsidian12.Notice("\u6279\u6CE8\u5DF2\u4FDD\u5B58\uFF0C\u4F46\u9605\u8BFB\u7B14\u8BB0\u540C\u6B65\u8C03\u5EA6\u5931\u8D25\u3002");
      }
    }
  }
  async indexCommittedDocument(document2, sidecar) {
    try {
      await this.updateIndex(await this.summaryEntry(document2, sidecar));
    } catch (error) {
      console.error("yh-inklight: index update failed after sidecar commit", error);
      new import_obsidian12.Notice("\u6279\u6CE8\u5DF2\u4FDD\u5B58\uFF0C\u4F46\u7D22\u5F15\u66F4\u65B0\u5931\u8D25\u3002\u8BF7\u68C0\u67E5\u540C\u6B65\u72B6\u6001\u548C\u5199\u5165\u6743\u9650\u3002");
    }
  }
  async addHighlight(file, highlight) {
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      highlights: [...document2.highlights, highlight].sort((a3, b3) => a3.anchor.startOffset - b3.anchor.startOffset),
      lastModified: (/* @__PURE__ */ new Date()).toISOString()
    }));
  }
  async addComment(file, comment) {
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      comments: [...document2.comments, comment].sort((a3, b3) => a3.anchor.startOffset - b3.anchor.startOffset),
      lastModified: (/* @__PURE__ */ new Date()).toISOString()
    }));
  }
  async addPdfHighlight(file, highlight, valid) {
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      pdfHighlights: [...document2.pdfHighlights, highlight].sort((a3, b3) => a3.anchor.pageNumber - b3.anchor.pageNumber),
      lastModified: (/* @__PURE__ */ new Date()).toISOString()
    }), valid);
  }
  async addPdfComment(file, comment, valid) {
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      pdfComments: [...document2.pdfComments, comment].sort((a3, b3) => a3.anchor.pageNumber - b3.anchor.pageNumber),
      lastModified: (/* @__PURE__ */ new Date()).toISOString()
    }), valid);
  }
  async updatePdfComment(file, comment, before) {
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      pdfComments: before ? mergeEdit(before, comment, document2.pdfComments) : document2.pdfComments.map((item) => item.id === comment.id ? comment : item),
      lastModified: (/* @__PURE__ */ new Date()).toISOString()
    }));
  }
  async updateComment(file, comment, before) {
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      comments: before ? mergeEdit(before, comment, document2.comments) : document2.comments.map((item) => item.id === comment.id ? comment : item),
      lastModified: (/* @__PURE__ */ new Date()).toISOString()
    }));
  }
  async updateCommentContent(file, commentId, content, title) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      comments: document2.comments.map((item) => {
        if (item.id !== commentId) {
          return item;
        }
        return {
          ...item,
          title,
          content,
          updatedAt: now
        };
      }),
      lastModified: now
    }));
  }
  async updatePdfCommentContent(file, commentId, content, title) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      pdfComments: document2.pdfComments.map((item) => {
        if (item.id !== commentId) {
          return item;
        }
        return {
          ...item,
          title,
          content,
          updatedAt: now
        };
      }),
      lastModified: now
    }));
  }
  async removeAnnotation(file, annotationId) {
    const path = file.path;
    const snapshot = this.getCachedDocument(path) ?? await this.getDocument(file);
    if (snapshot.filePath !== path) throw new AnnotationConflict(path);
    return this.deleteSelection(file, singleDeletion(snapshot, annotationId));
  }
  async deleteSelection(file, intent) {
    const { path } = intent;
    const requested = { ...intent };
    const valid = () => file.path === path && this.app.vault.getAbstractFileByPath(path) === file;
    return this.enqueueDocument(path, async () => {
      if (this.unverified.has(this.toSidecarPath(path))) {
        new import_obsidian12.Notice("\u4E0A\u4E00\u6B21\u5220\u9664\u7ED3\u679C\u5F85\u6838\u5BF9\uFF0C\u8BF7\u5148\u5237\u65B0\u6279\u6CE8\u3002");
        throw new AnnotationConflict(path);
      }
      const result = await this.commitChanges(file, (disk) => applyDeletion(disk, requested), valid, true);
      if (!result) throw new AnnotationConflict(path);
      return result;
    }, path, true);
  }
  async migrateFilePath(oldPath, file, updateNote) {
    const from = this.normalizeVaultPath(oldPath);
    const to = this.normalizeVaultPath(file.path);
    if (from === to) return;
    await this.enqueueDocument(from, async () => {
      const adapter = this.app.vault.adapter;
      const source = this.toSidecarPath(from);
      const target = this.toSidecarPath(to);
      const same = source === target;
      if (!await adapter.exists(source)) return;
      const raw = await adapter.read(source);
      const old = JSON.parse(raw);
      const backup = this.toBackupPath(source);
      const prior = same && old?.filePath === to && await adapter.exists(backup) ? JSON.parse(await adapter.read(backup)) : null;
      const resumed = prior?.filePath === from && JSON.stringify(this.normalizeDocument(prior, to), null, 2) === raw;
      if (!resumed) this.assertOwner(old, from);
      validateSidecar(old);
      const previous = this.app.vault.getAbstractFileByPath(from);
      if (previous && previous !== file) throw new Error("\u539F\u8DEF\u5F84\u4ECD\u6709\u5176\u4ED6\u6587\u4EF6\uFF0C\u5DF2\u505C\u6B62\u8FC1\u79FB");
      const next = this.normalizeDocument(old, to);
      const content = JSON.stringify(next, null, 2);
      const occupied = !same && await adapter.exists(target);
      if (occupied && (!await adapter.exists(backup) || await adapter.read(backup) !== raw || await adapter.read(target) !== content)) throw new Error("\u76EE\u6807\u6279\u6CE8\u5DF2\u5B58\u5728\uFF0C\u5DF2\u4FDD\u7559\u4E24\u4E2A\u6587\u4EF6");
      if (!same && !occupied && await adapter.exists(this.toBackupPath(target))) {
        const archived = JSON.parse(await adapter.read(this.toBackupPath(target)));
        this.assertOwner(archived, to);
      }
      if (!resumed && !occupied) {
        await this.backupExistingJson(source, from);
        if (await adapter.read(source) !== raw || !same && await adapter.exists(target)) {
          throw new Error("\u8FC1\u79FB\u671F\u95F4\u6279\u6CE8\u5DF2\u53D8\u5316");
        }
        await adapter.write(target, content);
      }
      this.verifyPersistedDocument(next, await this.readExistingJson(target), target);
      await this.updateIndex(await this.summaryEntry(next, target), from);
      this.forget(this.toCacheKey(from));
      this.remember(this.toCacheKey(to), next, await this.stamp(to));
      this.changeVersion++;
      await updateNote?.(next);
      await this.migrateExcerptFile(from, to, next.readingNoteBinding?.notePath);
      if (!same) {
        if (await adapter.read(target) !== content || await adapter.read(source) !== raw) {
          throw new Error("\u8FC1\u79FB\u671F\u95F4\u6279\u6CE8\u5DF2\u53D8\u5316\uFF0C\u5DF2\u4FDD\u7559\u539F\u6587\u4EF6");
        }
        await adapter.remove(source);
      }
    }, to);
  }
  /**
   * 重命名/移动源文件后，把对应的摘录导出文件一并迁移：
   * 1. 文件名从旧 basename 派生改为新 basename 派生（兼容 {-notes.md} 与 《名》摘录.md 两种历史格式）；
   * 2. 文件内容里所有指向旧路径的 source 引用（标题、[[wikilink]]、data-yh-source-path）替换为新路径。
   * 摘录文件不存在时静默跳过。
   */
  async migrateExcerptFile(oldPath, newPath, readingNotePath2) {
    if (oldPath === newPath) {
      return;
    }
    const oldBase = oldPath.replace(/\.[^.]+$/, "");
    const newBase = newPath.replace(/\.[^.]+$/, "");
    const oldParent = oldPath.split(/[\\/]/).slice(0, -1).join("/") || "/";
    const newParent = newPath.split(/[\\/]/).slice(0, -1).join("/") || "/";
    const candidates = [
      `${oldBase.split(/[\\/]/).pop()}-notes.md`,
      `\u300A${oldBase.split(/[\\/]/).pop()}\u300B\u6458\u5F55.md`
    ];
    for (const candidate of candidates) {
      const candidatePath = (0, import_obsidian12.normalizePath)(`${oldParent}/${candidate}`);
      if (candidatePath === readingNotePath2) continue;
      const excerptFile = this.app.vault.getAbstractFileByPath(candidatePath);
      if (!(excerptFile instanceof import_obsidian12.TFile)) {
        continue;
      }
      try {
        const content = await this.app.vault.read(excerptFile);
        const marker = EXPORT_MARKER.exec(content);
        const body = marker ? content.slice(marker[0].length) : content;
        if (marker) {
          if (marker[3] || marker[1] !== await this.exportKey(oldPath, "summary") || marker[2] !== await this.hashExportBody(body)) continue;
        } else if (!isLegacyExport(content, oldPath, candidate === candidates[0])) {
          continue;
        }
        const updatedBody = body.split(oldPath).join(newPath).split(encodeURIComponent(oldPath)).join(encodeURIComponent(newPath));
        const updated = marker ? await this.markExport(await this.exportKey(newPath, "summary"), updatedBody) : updatedBody;
        const newName = candidate.replace(oldBase.split(/[\\/]/).pop(), newBase.split(/[\\/]/).pop());
        const targetPath = (0, import_obsidian12.normalizePath)(`${newParent}/${newName}`);
        await this.app.vault.process(excerptFile, (latest) => {
          if (latest !== content) throw new Error("Export changed during source migration");
          return updated;
        });
        if (targetPath !== candidatePath && !this.app.vault.getAbstractFileByPath(targetPath)) {
          await this.app.vault.rename(excerptFile, targetPath);
        }
      } catch (error) {
        console.warn("yh-inklight: migrate excerpt file failed", candidatePath, error);
        throw error;
      }
    }
  }
  // ===== EPUB 标注 CRUD =====
  async addEpubHighlight(file, highlight) {
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      epubHighlights: [...document2.epubHighlights, highlight],
      lastModified: (/* @__PURE__ */ new Date()).toISOString()
    }));
  }
  async addEpubComment(file, comment) {
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      epubComments: [...document2.epubComments, comment],
      lastModified: (/* @__PURE__ */ new Date()).toISOString()
    }));
  }
  async updateEpubComment(file, comment, before) {
    return this.mutateDocument(file, (document2) => ({
      ...document2,
      epubComments: before ? mergeEdit(before, comment, document2.epubComments) : document2.epubComments.map((item) => item.id === comment.id ? comment : item),
      lastModified: (/* @__PURE__ */ new Date()).toISOString()
    }));
  }
  // ===== EPUB 进度 =====
  async getEpubProgress(file) {
    const document2 = await this.getDocument(file);
    return document2.epubProgress ?? null;
  }
  async saveEpubProgress(file, progress) {
    await this.saveProgress(file, { epubProgress: progress });
  }
  // ===== PDF 进度 =====
  async getPdfProgress(file) {
    const document2 = await this.getDocument(file);
    return document2.pdfProgress ?? null;
  }
  async savePdfProgress(file, progress) {
    await this.saveProgress(file, { pdfProgress: progress });
  }
  async saveProgress(file, patch) {
    const path = file.path;
    await this.enqueueDocument(path, async () => {
      const valid = () => file.path === path && this.app.vault.getAbstractFileByPath(path) === file;
      const result = await this.commitChanges(file, (disk) => {
        const next = { ...disk, lastModified: (/* @__PURE__ */ new Date()).toISOString() };
        if ("pdfProgress" in patch) next.pdfProgress = latestProgress(patch.pdfProgress, disk.pdfProgress);
        else next.epubProgress = latestProgress(patch.epubProgress, disk.epubProgress);
        if (disk.lastModified > next.lastModified) next.lastModified = disk.lastModified;
        return next;
      }, valid);
      if (!result) throw new Error("\u6765\u6E90\u5DF2\u6539\u540D\uFF0C\u8BF7\u91CD\u8BD5");
    });
  }
  // ===== 旧版书签兼容字段（EPUB/PDF 通用）=====
  async exportNotes(file, format = "summary", folder = "") {
    const document2 = await this.getDocument(file);
    const baseName = file.basename || file.name.replace(/\.md$/i, "");
    const suffix = format === "summary" ? "" : `-${format}`;
    const lines = buildExportLines(`Notes for ${file.path}`, [{ filePath: file.path, document: document2 }], format, this.getAnnotationTags());
    return this.writeExport(folder, file.parent?.path ?? "", `${baseName}-notes${suffix}`, file.path, format, lines.join("\n"));
  }
  async exportAllNotes(format = "summary", folder = "") {
    const documents = await this.getIndexedDocuments();
    const suffix = format === "summary" ? "" : `-${format}`;
    const sources = documents.map((document2) => ({ filePath: document2.filePath, document: document2 }));
    const lines = buildExportLines("\u58A8\u5149\u6279\u6CE8\u5168\u5E93\u6C47\u603B", sources, format, this.getAnnotationTags());
    return this.writeExport(folder, "", `inklight-all-notes${suffix}`, null, format, lines.join("\n"));
  }
  prepareFilteredExport(documents, cards, format) {
    const version = this.version;
    const ids = /* @__PURE__ */ new Set();
    let cardCount = 0;
    for (const card of cards) {
      if (format === "notes-only" && (!card.note || !card.content.trim())) continue;
      cardCount++;
      const key = (kind, id) => JSON.stringify([card.sourcePath, card.mode, kind, id]);
      if (card.highlight && format !== "notes-only") ids.add(key("highlight", card.highlight.id));
      if (card.note) ids.add(key("note", card.note.id));
    }
    const tags = this.getAnnotationTags();
    const entries = [];
    for (const document2 of documents) {
      if (conflictingIds(document2).size) throw new Error("\u6279\u6CE8 ID \u51B2\u7A81\uFF0C\u5DF2\u505C\u6B62\u5BFC\u51FA");
      for (const entry of collectExportEntries({ filePath: document2.filePath, document: document2 }, tags)) {
        if (ids.delete(JSON.stringify([entry.sourcePath, entry.mode, entry.kind, entry.id]))) entries.push(entry);
      }
    }
    if (ids.size) throw new Error("\u7B5B\u9009\u7ED3\u679C\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
    return {
      cardCount,
      count: entries.length,
      write: async (file, folder, valid) => {
        if (!entries.length) throw new Error("\u7B5B\u9009\u7ED3\u679C\u4E3A\u7A7A");
        const guard = () => {
          if (this.version !== version || !valid()) throw new Error("\u6279\u6CE8\u6216\u7B5B\u9009\u6761\u4EF6\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4");
        };
        guard();
        const name = (file?.basename || "inklight-all") + "-notes-filtered";
        const body = renderExportEntries("\u58A8\u5149\u6279\u6CE8 \xB7 \u7B5B\u9009\u7ED3\u679C", entries, format).join("\n");
        return this.writeExport(folder, file?.parent?.path ?? "", name, file?.path ?? null, format, body, guard);
      }
    };
  }
  async exportKey(source, format) {
    return this.hashString(JSON.stringify([source, format]));
  }
  async hashExportBody(body) {
    return this.hashString(body.replace(/\r\n/g, "\n"));
  }
  async markExport(key, body, custom = false) {
    return `<!-- yh-inklight:export:v1 ${key} ${await this.hashExportBody(body)}${custom ? " custom" : ""} -->
${body}`;
  }
  async writeExport(folder, fallback, name, source, format, body, snapshotGuard) {
    const custom = normalizeExportFolder(folder);
    if (custom === null) throw new Error("\u6279\u6CE8\u5BFC\u51FA\u6587\u4EF6\u5939\u65E0\u6548");
    const destination = custom || fallback;
    if (custom && custom !== "/") await this.ensureExportFolder(custom);
    const key = snapshotGuard ? await this.hashString(JSON.stringify(["filtered", source, format, body])) : await this.exportKey(source, format);
    const content = await this.markExport(key, body, Boolean(custom));
    for (let number = 1; number <= 1e3; number++) {
      const filename = `${name}${number === 1 ? "" : ` (${number})`}.md`;
      const path = destination && destination !== "/" ? (0, import_obsidian12.normalizePath)(`${destination}/${filename}`) : filename;
      const existing = this.app.vault.getAbstractFileByPath(path);
      if (!existing) {
        if (await this.app.vault.adapter.exists(path)) continue;
        try {
          snapshotGuard?.();
          return await this.app.vault.create(path, content);
        } catch (error) {
          if (this.app.vault.getAbstractFileByPath(path) || await this.app.vault.adapter.exists(path)) continue;
          throw error;
        }
      }
      if (snapshotGuard || !(existing instanceof import_obsidian12.TFile)) continue;
      const previous = await this.app.vault.read(existing);
      const marker = EXPORT_MARKER.exec(previous);
      if (!marker || marker[1] !== key || marker[2] !== await this.hashExportBody(previous.slice(marker[0].length))) continue;
      let replaced = false;
      await this.app.vault.process(existing, (latest) => {
        replaced = latest === previous;
        return replaced ? content : latest;
      });
      if (replaced) return existing;
    }
    throw new Error("\u540C\u540D\u5BFC\u51FA\u6587\u4EF6\u8FC7\u591A\uFF0C\u8BF7\u66F4\u6362\u6279\u6CE8\u5BFC\u51FA\u6587\u4EF6\u5939");
  }
  async ensureExportFolder(path) {
    let current = "";
    for (const part of path.split("/")) {
      current = current ? `${current}/${part}` : part;
      const existing = this.app.vault.getAbstractFileByPath(current);
      if (existing instanceof import_obsidian12.TFolder) continue;
      if (existing || await this.app.vault.adapter.exists(current)) throw new Error(`\u6279\u6CE8\u5BFC\u51FA\u76EE\u5F55\u4E0D\u53EF\u7528\uFF1A${current}`);
      try {
        await this.app.vault.createFolder(current);
      } catch (error) {
        if (!(this.app.vault.getAbstractFileByPath(current) instanceof import_obsidian12.TFolder)) throw error;
      }
    }
  }
  async testWriteAccess() {
    await this.ensureStoreDir();
    const testPath = (0, import_obsidian12.normalizePath)(`${STORE_DIR}/.write-test.json`);
    const payload = JSON.stringify({ ok: true, timestamp: (/* @__PURE__ */ new Date()).toISOString() }, null, 2);
    try {
      await this.app.vault.adapter.write(testPath, payload);
      const persisted = await this.app.vault.adapter.read(testPath);
      if (persisted !== payload) {
        throw new Error("Write test content mismatch");
      }
      await this.deleteIfExists(testPath);
      return testPath;
    } catch (error) {
      new import_obsidian12.Notice(`\u58A8\u5149\u6279\u6CE8\u5B58\u50A8\u6D4B\u8BD5\u5931\u8D25\uFF1A${testPath}`);
      throw new AnnotationStoreWriteError(testPath, error);
    }
  }
  async hashFile(file) {
    if (file.extension === "md") {
      return this.hashString(await this.app.vault.cachedRead(file));
    }
    const bytes = await this.app.vault.readBinary(file);
    return this.hashBytes(bytes);
  }
  toSidecarPath(filePath) {
    const legacyPath = this.toLegacySidecarPath(filePath);
    const legacyName = legacyPath.split("/").pop() ?? "";
    if (legacyName.length <= MAX_LEGACY_SIDECAR_NAME_LENGTH) {
      return legacyPath;
    }
    return this.toCompactSidecarPath(filePath);
  }
  toLegacySidecarPath(filePath) {
    const safeName = this.normalizeVaultPath(filePath).toLowerCase().split(/[\\/]/).map((part) => encodeURIComponent(part)).join("__");
    return (0, import_obsidian12.normalizePath)(`${STORE_DIR}/${safeName}.json`);
  }
  toCompactSidecarPath(filePath) {
    const normalizedPath = this.normalizeVaultPath(filePath).toLowerCase();
    const fileName = normalizedPath.split(/[\\/]/).pop() ?? "annotation";
    const encodedName = encodeURIComponent(fileName).replace(/%/g, "_").replace(/[^a-z0-9._-]/g, "_");
    const prefix = encodedName.slice(0, MAX_COMPACT_SIDECAR_PREFIX_LENGTH).replace(/[._-]+$/g, "") || "annotation";
    return (0, import_obsidian12.normalizePath)(`${STORE_DIR}/${prefix}--${hashPath2(normalizedPath)}.json`);
  }
  createEmptyDocument(file) {
    return {
      filePath: this.normalizeVaultPath(file.path),
      fileHash: "",
      lastModified: (/* @__PURE__ */ new Date()).toISOString(),
      highlights: [],
      comments: [],
      pdfHighlights: [],
      pdfComments: [],
      epubHighlights: [],
      epubComments: [],
      bookmarks: [],
      canvasNodes: []
    };
  }
  normalizeDocument(document2, filePath) {
    return {
      ...document2,
      filePath,
      fileHash: document2.fileHash ?? "",
      lastModified: document2.lastModified ?? (/* @__PURE__ */ new Date()).toISOString(),
      highlights: document2.highlights ?? [],
      comments: document2.comments ?? [],
      pdfHighlights: document2.pdfHighlights ?? [],
      pdfComments: document2.pdfComments ?? [],
      epubHighlights: document2.epubHighlights ?? [],
      epubComments: document2.epubComments ?? [],
      epubProgress: document2.epubProgress,
      pdfProgress: document2.pdfProgress,
      readingNoteBinding: document2.readingNoteBinding,
      bookmarks: document2.bookmarks ?? [],
      canvasBinding: document2.canvasBinding,
      canvasNodes: document2.canvasNodes ?? []
    };
  }
  toIndexEntry(document2, sidecarPath) {
    return {
      filePath: document2.filePath,
      sidecarPath,
      fileHash: document2.fileHash,
      highlightCount: document2.highlights.length + document2.pdfHighlights.length,
      commentCount: document2.comments.length + document2.pdfComments.length,
      epubHighlightCount: document2.epubHighlights.length,
      epubCommentCount: document2.epubComments.length,
      bookmarkCount: document2.bookmarks.length,
      updatedAt: document2.lastModified
    };
  }
  async ensureStoreDir() {
    await this.ensureDir(STORE_DIR);
  }
  async ensureDir(path) {
    const normalizedPath = (0, import_obsidian12.normalizePath)(path);
    if (!await this.app.vault.adapter.exists(normalizedPath)) {
      await this.app.vault.adapter.mkdir(normalizedPath);
    }
  }
  verifyPersistedDocument(expected, persisted, sidecarPath) {
    this.assertOwner(persisted, expected.filePath);
    validateSidecar(persisted);
    const normalizedPersisted = this.normalizeDocument(persisted, expected.filePath);
    if (JSON.stringify(normalizedPersisted) !== JSON.stringify(expected)) {
      throw new Error(`Persisted sidecar verification failed: ${sidecarPath}`);
    }
  }
  async readDocumentFromDisk(file) {
    return (await this.readSnapshot(file)).disk;
  }
  async readSnapshot(file) {
    const source = file.path;
    const sidecarPath = this.toSidecarPath(source);
    const adapter = this.app.vault.adapter;
    if (!await adapter.exists(sidecarPath)) {
      return { raw: null, disk: this.createEmptyDocument(file) };
    }
    try {
      const raw = await adapter.read(sidecarPath);
      const document2 = JSON.parse(raw);
      this.assertOwner(document2, source);
      validateSidecar(document2);
      return { raw, disk: this.normalizeDocument(document2, source) };
    } catch (error) {
      if (error instanceof AnnotationStoreReadError) throw error;
      new import_obsidian12.Notice(`\u58A8\u5149\u6279\u6CE8\u65E0\u6CD5\u8BFB\u53D6 ${sidecarPath}\uFF0C\u5DF2\u505C\u6B62\u5199\u5165\u4EE5\u4FDD\u62A4\u6279\u6CE8\u6570\u636E\u3002`);
      throw new AnnotationStoreReadError(sidecarPath, error);
    }
  }
  toBackupPath(path) {
    return (0, import_obsidian12.normalizePath)(`${path}.bak`);
  }
  assertOwner(document2, source) {
    if (document2?.filePath === source) return;
    this.forget(this.toCacheKey(source));
    new import_obsidian12.Notice("\u6279\u6CE8\u6587\u4EF6\u6765\u6E90\u51B2\u7A81\uFF0C\u5DF2\u505C\u6B62\u8BFB\u5199\u3002\u8BF7\u5907\u4EFD .obsidian-annotations \u5E76\u6838\u5BF9\u6765\u6E90\u8DEF\u5F84\u3002", 8e3);
    throw new AnnotationStoreReadError(this.toSidecarPath(source), new Error("\u6279\u6CE8\u6765\u6E90\u4E0D\u5339\u914D"));
  }
  async backupExistingJson(path, source) {
    const adapter = this.app.vault.adapter;
    const raw = await adapter.read(path);
    this.assertOwner(JSON.parse(raw), source);
    const backup = this.toBackupPath(path);
    await adapter.write(backup, raw);
    if (await adapter.read(backup) !== raw || await adapter.read(path) !== raw) {
      throw new Error("\u5907\u4EFD\u5931\u8D25\u6216\u6279\u6CE8\u5DF2\u53D8\u5316");
    }
  }
  async indexRaw() {
    const adapter = this.app.vault.adapter;
    return await adapter.exists(INDEX_PATH) ? adapter.read(INDEX_PATH) : null;
  }
  parseIndex(raw) {
    if (raw === null) return EMPTY_INDEX;
    try {
      const value = JSON.parse(raw);
      return isAnnotationIndex(value) && !Array.isArray(value.files) && Object.entries(value.files).every(([path, entry]) => entry?.filePath === path && entry.sidecarPath === this.toSidecarPath(path) && [entry.highlightCount, entry.commentCount, entry.epubHighlightCount, entry.epubCommentCount, entry.bookmarkCount].every((count) => Number.isSafeInteger(count) && count >= 0)) ? value : null;
    } catch {
      return null;
    }
  }
  async reconcileIndex() {
    const adapter = this.app.vault.adapter;
    for (let attempt = 0; attempt < 3; attempt++) {
      const raw = await this.indexRaw();
      const known = this.parseIndex(raw);
      const paths = (await adapter.list(STORE_DIR)).files.map((path) => (0, import_obsidian12.normalizePath)(path)).filter((path) => path.endsWith(".json") && path !== INDEX_PATH && !/(?:\.bak|\.tmp|\.conflict|\.sync-conflict[^/]*)\.json$/i.test(path));
      if (!known && raw !== null) {
        if (!await adapter.exists(INDEX_BACKUP_PATH)) {
          await adapter.write(INDEX_BACKUP_PATH, raw);
          if (await adapter.read(INDEX_BACKUP_PATH) !== raw) throw new Error("\u7D22\u5F15\u5907\u4EFD\u5931\u8D25");
        } else if (await adapter.read(INDEX_BACKUP_PATH) !== raw) {
          const copy = INDEX_BACKUP_PATH + "." + Date.now();
          await adapter.write(copy, raw);
          if (await adapter.read(copy) !== raw) throw new Error("\u7D22\u5F15\u5907\u4EFD\u5931\u8D25");
        }
      }
      const byPath = new Map(Object.values(known?.files ?? {}).map((entry) => [entry.sidecarPath, entry]));
      const files = /* @__PURE__ */ Object.create(null);
      this.invalidPaths.clear();
      for (let i3 = 0; i3 < paths.length; i3++) {
        if (i3 && i3 % 32 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
        const path = paths[i3];
        const existing = byPath.get(path);
        if (existing?.summary) {
          files[existing.filePath] = existing;
          continue;
        }
        const content = await adapter.read(path);
        try {
          const doc = JSON.parse(content);
          validateSidecar(doc);
          if (this.toSidecarPath(doc.filePath) !== path) throw new Error("\u6765\u6E90\u4E0D\u5339\u914D");
          files[doc.filePath] = await this.summaryEntry(this.normalizeDocument(doc, doc.filePath), path);
        } catch {
          this.invalidPaths.add(path);
        }
      }
      const next = { ...known ?? EMPTY_INDEX, files };
      if (known && Object.keys(files).length === byPath.size && Object.values(files).every((e3) => byPath.get(e3.sidecarPath) === e3)) {
        this.index = next;
        return;
      }
      if (!Object.keys(files).length && this.invalidPaths.size) throw new Error("\u6CA1\u6709\u53EF\u6838\u5B9E\u7684\u6279\u6CE8\u6587\u4EF6");
      if (await this.replaceIndex(raw, next)) {
        if (!known) new import_obsidian12.Notice("\u58A8\u5149\u6279\u6CE8\u7D22\u5F15\u5DF2\u5907\u4EFD\u5E76\u91CD\u5EFA\u3002");
        return;
      }
    }
    throw new Error("\u7D22\u5F15\u6301\u7EED\u53D8\u5316");
  }
  async replaceIndex(raw, next) {
    if (this.indexLocked) throw new Error("\u7D22\u5F15\u5DF2\u6682\u505C\u5199\u5165");
    const content = JSON.stringify(next, null, 2);
    const adapter = this.app.vault.adapter;
    if (raw === null) {
      if (await adapter.exists(INDEX_PATH)) return false;
      await adapter.write(INDEX_PATH, content);
    } else {
      const stale = new Error("\u7D22\u5F15\u5DF2\u53D8\u5316");
      try {
        await adapter.process(INDEX_PATH, (latest) => {
          if (latest !== raw) throw stale;
          return content;
        });
      } catch (error) {
        if (error === stale) return false;
        throw error;
      }
    }
    if (await this.indexRaw() !== content) return false;
    this.index = next;
    return true;
  }
  async updateIndex(entry, remove) {
    await this.enqueueIndexWrite(async () => {
      for (let i3 = 0; i3 < 3; i3++) {
        const raw = await this.indexRaw();
        const current = this.parseIndex(raw);
        if (!current) throw new Error("\u7D22\u5F15\u635F\u574F\uFF0C\u8BF7\u91CD\u542F\u540E\u6838\u5BF9");
        const files = { ...raw === null ? this.index.files : current.files, [entry.filePath]: entry };
        if (remove && remove !== entry.filePath) delete files[remove];
        if (await this.replaceIndex(raw, { ...current, files })) return;
      }
      throw new Error("\u7D22\u5F15\u6301\u7EED\u53D8\u5316");
    });
  }
  async readExistingJson(path) {
    const normalizedPath = (0, import_obsidian12.normalizePath)(path);
    if (!await this.app.vault.adapter.exists(normalizedPath)) {
      throw new Error(`Expected JSON file does not exist: ${normalizedPath}`);
    }
    return JSON.parse(await this.app.vault.adapter.read(normalizedPath));
  }
  async deleteIfExists(path) {
    const normalizedPath = (0, import_obsidian12.normalizePath)(path);
    if (await this.app.vault.adapter.exists(normalizedPath)) {
      await this.app.vault.adapter.remove(normalizedPath);
    }
  }
  enqueueDocument(filePath, task, destination = filePath, handlesPending = false) {
    const keys = /* @__PURE__ */ new Set([this.toSidecarPath(filePath), this.toSidecarPath(destination)]);
    const previous = Array.from(keys, (key) => this.documentWrites.get(key));
    const next = Promise.all(previous).then(async () => {
      if (!handlesPending) {
        for (const key of keys) if (this.unverified.has(key)) await this.checkDelete(key);
      }
      return task();
    });
    const tail = next.then(() => void 0, () => void 0);
    for (const key of keys) this.documentWrites.set(key, tail);
    void tail.then(() => {
      for (const key of keys) if (this.documentWrites.get(key) === tail) this.documentWrites.delete(key);
    });
    return next;
  }
  enqueueIndexWrite(task) {
    const next = this.indexWriteTail.catch(() => void 0).then(task);
    this.indexWriteTail = next.then(() => void 0, () => void 0);
    return next;
  }
  findTargetInDocument(filePath, document2, annotationId) {
    if (conflictingIds(document2).has(annotationId)) throw new Error("\u6279\u6CE8 ID \u51B2\u7A81");
    const markdown = document2.highlights.find((item) => item.id === annotationId) ?? document2.comments.find((item) => item.id === annotationId);
    if (markdown) {
      return { filePath, id: annotationId, mode: "md", anchor: markdown.anchor };
    }
    const pdf = document2.pdfHighlights.find((item) => item.id === annotationId) ?? document2.pdfComments.find((item) => item.id === annotationId);
    if (pdf) {
      return { filePath, id: annotationId, mode: "pdf", anchor: pdf.anchor };
    }
    const epub = document2.epubHighlights.find((item) => item.id === annotationId) ?? document2.epubComments.find((item) => item.id === annotationId);
    return epub ? { filePath, id: annotationId, mode: "epub", anchor: epub.anchor } : null;
  }
  normalizeVaultPath(filePath) {
    return (0, import_obsidian12.normalizePath)(filePath);
  }
  toCacheKey(filePath) {
    return this.normalizeVaultPath(filePath);
  }
  async hashString(content) {
    return this.hashBytes(new TextEncoder().encode(content));
  }
  async hashBytes(bytes) {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }
};
function readingAnnotationsChanged(before, after) {
  const fields2 = ["pdfHighlights", "pdfComments", "epubHighlights", "epubComments"];
  return fields2.some((field) => before[field] !== after[field] && JSON.stringify(before[field]) !== JSON.stringify(after[field]));
}
function hashPath2(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
function isAnnotationIndex(value) {
  if (!value || typeof value !== "object") {
    return false;
  }
  const candidate = value;
  return candidate.version === EMPTY_INDEX.version && !!candidate.files && typeof candidate.files === "object" && !Array.isArray(candidate.files);
}
function cloneDocument(document2) {
  return JSON.parse(JSON.stringify(document2));
}
function isLegacyExport(content, source, summary) {
  const lines = content.split(/\r?\n/);
  if (summary) {
    return lines[0] === `# Notes for ${source}` && lines[1] === "" && /^Exported: \d{4}-\d{2}-\d{2}T/.test(lines[2] ?? "");
  }
  return lines[0] === "---" && lines[1] === `source: ${source}` && /^exportedAt: \d{4}-\d{2}-\d{2}T/.test(lines[2] ?? "");
}
function buildExportLines(title, sources, format, tags) {
  const entries = sources.flatMap((source) => collectExportEntries(source, tags));
  return renderExportEntries(title, entries, format);
}
function renderExportEntries(title, entries, format) {
  const lines = [`# ${title}`, "", `Exported: ${(/* @__PURE__ */ new Date()).toISOString()}`, ""];
  if (!entries.length) {
    return [...lines, "No annotations found.", ""];
  }
  if (format === "by-color") {
    return [...lines, ...renderByColor(entries)];
  }
  if (format === "notes-only") {
    return [...lines, ...renderNotesOnly(entries)];
  }
  return [...lines, ...renderSummary(entries)];
}
function collectExportEntries(source, tags) {
  return [
    ...source.document.highlights.map((highlight) => ({
      id: highlight.id,
      kind: "highlight",
      mode: "md",
      sourcePath: source.filePath,
      color: highlight.color,
      text: highlight.anchor.selectedText,
      content: "",
      createdAt: highlight.createdAt,
      pageNumber: null,
      startOffset: highlight.anchor.startOffset
    })),
    ...source.document.comments.map((comment) => ({
      id: comment.id,
      kind: "note",
      mode: "md",
      sourcePath: source.filePath,
      color: comment.color,
      text: comment.anchor.selectedText,
      content: comment.content,
      createdAt: comment.updatedAt || comment.createdAt,
      pageNumber: null,
      startOffset: comment.anchor.startOffset,
      tagName: resolveAnnotationTag(tags, comment)?.name
    })),
    ...source.document.pdfHighlights.map((highlight) => ({
      id: highlight.id,
      kind: "highlight",
      mode: "pdf",
      sourcePath: source.filePath,
      color: highlight.color,
      text: highlight.anchor.selectedText,
      content: "",
      createdAt: highlight.createdAt,
      pageNumber: highlight.anchor.pageNumber,
      startOffset: Number.MAX_SAFE_INTEGER,
      pdfRects: JSON.stringify(highlight.anchor.rects)
    })),
    ...source.document.pdfComments.map((comment) => ({
      id: comment.id,
      kind: "note",
      mode: "pdf",
      sourcePath: source.filePath,
      color: comment.color,
      text: comment.anchor.selectedText,
      content: comment.content,
      createdAt: comment.updatedAt || comment.createdAt,
      pageNumber: comment.anchor.pageNumber,
      startOffset: Number.MAX_SAFE_INTEGER,
      pdfRects: JSON.stringify(comment.anchor.rects),
      tagName: resolveAnnotationTag(tags, comment)?.name
    })),
    ...source.document.epubHighlights.map((highlight) => ({
      id: highlight.id,
      kind: "highlight",
      mode: "epub",
      sourcePath: source.filePath,
      color: highlight.color,
      text: highlight.anchor.selectedText,
      content: "",
      createdAt: highlight.createdAt,
      pageNumber: null,
      chapter: highlight.anchor.chapter,
      cfiRange: highlight.anchor.cfiRange,
      startOffset: Number.MAX_SAFE_INTEGER
    })),
    ...source.document.epubComments.map((comment) => ({
      id: comment.id,
      kind: "note",
      mode: "epub",
      sourcePath: source.filePath,
      color: comment.color,
      text: comment.anchor.selectedText,
      content: comment.note,
      createdAt: comment.createdAt,
      pageNumber: null,
      chapter: comment.anchor.chapter,
      cfiRange: comment.anchor.cfiRange,
      startOffset: Number.MAX_SAFE_INTEGER,
      tagName: resolveAnnotationTag(tags, comment)?.name
    }))
  ].sort((left, right) => {
    return left.sourcePath.localeCompare(right.sourcePath) || left.startOffset - right.startOffset;
  });
}
function renderSummary(entries) {
  const highlights = entries.filter((entry) => entry.kind === "highlight");
  const notes = entries.filter((entry) => entry.kind === "note");
  return [
    "## Highlights",
    "",
    ...highlights.flatMap((entry) => renderAnnotationBlock(entry)),
    "",
    "## Notes",
    "",
    ...notes.flatMap((entry) => renderAnnotationBlock(entry))
  ];
}
function renderByColor(entries) {
  const colors = ["yellow", "green", "blue", "pink", "orange", "purple"];
  return colors.flatMap((color) => {
    const colorEntries = entries.filter((entry) => entry.color === color);
    if (!colorEntries.length) {
      return [];
    }
    return [
      `## ${color}`,
      "",
      ...colorEntries.flatMap((entry) => {
        return renderAnnotationBlock(entry);
      })
    ];
  });
}
function renderNotesOnly(entries) {
  const notes = entries.filter((entry) => entry.kind === "note" && entry.content.trim());
  if (!notes.length) {
    return ["No notes found.", ""];
  }
  return ["## Notes", "", ...notes.flatMap((entry) => renderAnnotationBlock(entry))];
}
function renderAnnotationBlock(entry) {
  const blockId = `${entry.mode}-${entry.id}`;
  const calloutType = entry.mode === "epub" ? "inklight-epub" : entry.mode === "pdf" ? "inklight-pdf" : "inklight-md";
  const header = `> [!${calloutType}|${entry.color}] ${entrySource(entry)} - ${entry.createdAt} ^${blockId}`;
  const lines = [header];
  for (const line of entry.text.split(/\r?\n/)) {
    lines.push(`> ${line}`);
  }
  if (entry.tagName) {
    lines.push(">");
    lines.push(`> \u6807\u7B7E\uFF1A${entry.tagName}`);
  }
  if (entry.content.trim()) {
    lines.push(">");
    for (const line of entry.content.split(/\r?\n/)) {
      lines.push(`> Note: ${line}`);
    }
  }
  lines.push(">");
  lines.push(`> [\u8FD4\u56DE\u539F\u6587](${createAnnotationUri(entry.sourcePath, entry.id)})`);
  const anchor = hiddenAnchor(entry);
  if (anchor) {
    lines.push(anchor);
  }
  lines.push("");
  return lines;
}
function hiddenAnchor(entry) {
  if (entry.mode === "epub" && entry.cfiRange) {
    return `> <span style="display:none" data-yh-id="${escapeHtmlAttribute(entry.id)}" data-yh-mode="epub" data-yh-cfi="${escapeHtmlAttribute(entry.cfiRange)}" data-yh-source-path="${escapeHtmlAttribute(entry.sourcePath)}"></span>`;
  }
  if (entry.mode === "pdf" && entry.pageNumber) {
    const rects = entry.pdfRects ? ` data-yh-pdf-rects="${escapeHtmlAttribute(entry.pdfRects)}"` : "";
    return `> <span style="display:none" data-yh-id="${escapeHtmlAttribute(entry.id)}" data-yh-mode="pdf" data-yh-pdf-page="${entry.pageNumber}" data-yh-source-path="${escapeHtmlAttribute(entry.sourcePath)}" data-yh-pdf-id="${escapeHtmlAttribute(entry.id)}"${rects}></span>`;
  }
  return `> <span style="display:none" data-yh-id="${escapeHtmlAttribute(entry.id)}" data-yh-mode="md" data-yh-source-path="${escapeHtmlAttribute(entry.sourcePath)}"></span>`;
}
function escapeHtmlAttribute(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function entrySource(entry) {
  if (entry.pageNumber) {
    return `${entry.sourcePath} p.${entry.pageNumber}`;
  }
  if (entry.mode === "epub" && entry.chapter?.trim()) {
    return `${entry.sourcePath} \xB7 ${entry.chapter.trim()}`;
  }
  return entry.sourcePath;
}

// src/views/annotationPopover.ts
var import_obsidian13 = require("obsidian");
var AnnotationPopover = class {
  constructor(options) {
    this.options = options;
    this.element = document.body.createDiv({ cls: "yh-annotation-popover" });
    this.element.addEventListener("click", (event) => event.stopPropagation());
    this.hide();
  }
  destroy() {
    this.element.remove();
  }
  show(options) {
    this.element.empty();
    this.element.toggleClass("is-visible", true);
    const header = this.element.createDiv({ cls: "yh-popover-header" });
    header.createSpan({ cls: "yh-popover-title", text: "\u6279\u6CE8" });
    const close = header.createEl("button", {
      cls: "yh-icon-button",
      attr: { type: "button", title: "\u5173\u95ED\u6279\u6CE8\u5F39\u5C42" }
    });
    (0, import_obsidian13.setIcon)(close, "x");
    close.addEventListener("click", () => this.hide());
    const list = this.element.createDiv({ cls: "yh-popover-list" });
    for (const item of options.items) {
      this.renderItem(list, item, options.sourcePath);
    }
    this.place(options.rect);
  }
  hide() {
    this.element.toggleClass("is-visible", false);
    this.element.empty();
  }
  static itemFromAnnotation(annotation) {
    const isComment = "content" in annotation;
    return {
      id: annotation.id,
      color: annotation.color,
      kind: isComment ? "comment" : "highlight",
      quote: annotation.anchor.selectedText,
      content: isComment ? annotation.content : void 0,
      author: isComment ? annotation.author : void 0
    };
  }
  renderItem(container, item, sourcePath) {
    const card = container.createDiv({
      cls: "yh-popover-card",
      attr: {
        "data-yh-color": item.color,
        "data-yh-id": item.id
      }
    });
    const meta = card.createDiv({ cls: "yh-popover-meta" });
    meta.createSpan({ cls: "yh-color-chip", text: COLOR_LABELS[item.color], attr: { "data-yh-color": item.color } });
    meta.createSpan({ text: item.kind === "comment" ? item.author ?? "\u8BFB\u8005" : "\u4EC5\u9AD8\u4EAE" });
    card.createDiv({ cls: "yh-popover-quote", text: item.quote });
    if (!item.content) {
      card.createDiv({ cls: "yh-popover-empty", text: "\u6682\u65E0\u9644\u52A0\u4FBF\u7B7E\u3002" });
      return;
    }
    const body = card.createDiv({ cls: "yh-popover-body" });
    import_obsidian13.MarkdownRenderer.render(this.options.app, item.content, body, sourcePath, this.options.component);
  }
  place(rect) {
    const width = Math.min(320, window.innerWidth - 24);
    const left = clamp(rect.left + rect.width / 2 - width / 2, 12, window.innerWidth - width - 12);
    const below = rect.bottom + 10;
    const top = below + 220 > window.innerHeight ? Math.max(12, rect.top - 230) : below;
    this.element.style.width = `${width}px`;
    this.element.style.left = `${left}px`;
    this.element.style.top = `${top}px`;
  }
};
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// src/views/sidebarView.ts
var import_obsidian14 = require("obsidian");

// src/utils/format.ts
function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// src/views/sidebarView.ts
var ANNOTATION_SIDEBAR_VIEW = "yh-inklight-sidebar";
var ALL_TAGS_FILTER = "__all__";
var UNTAGGED_FILTER = "__untagged__";
var AnnotationSidebarView = class extends import_obsidian14.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.filtersOpen = !import_obsidian14.Platform.isMobile;
    this.annotationScope = "current";
    this.query = "";
    this.color = "all";
    this.chapter = "";
    this.chapterKeys = /* @__PURE__ */ new Map();
    this.type = "all";
    this.tag = ALL_TAGS_FILTER;
    this.sort = "document";
    this.exportFormat = "summary";
    this.renderToken = 0;
    this.renderTimer = null;
    this.searchTimer = null;
    this.sourcePath = null;
    this.page = 0;
    this.pageSize = 40;
    this.closed = false;
    this.cardComponent = null;
    this.viewportCleanup = null;
    this.deleting = /* @__PURE__ */ new WeakSet();
    this.cardSources = /* @__PURE__ */ new WeakMap();
    this.cardCache = null;
  }
  getViewType() {
    return ANNOTATION_SIDEBAR_VIEW;
  }
  getDisplayText() {
    return "\u58A8\u5149\u6279\u6CE8";
  }
  getIcon() {
    return "yh-inklight-icon";
  }
  setSourceFile(file) {
    if (file && (file.extension === "md" || isReadingNoteSource(file))) {
      if (this.sourcePath !== file.path) {
        this.page = 0;
        this.chapter = "";
      }
      this.sourcePath = file.path;
    }
  }
  async onOpen() {
    this.closed = false;
    this.containerEl.addClass("yh-sidebar");
    const viewport = this.containerEl.ownerDocument.defaultView?.visualViewport;
    if (import_obsidian14.Platform.isMobile && viewport) {
      const resize = () => this.syncViewport();
      viewport.addEventListener("resize", resize);
      viewport.addEventListener("scroll", resize);
      const cleanup = () => {
        viewport.removeEventListener("resize", resize);
        viewport.removeEventListener("scroll", resize);
      };
      this.viewportCleanup = cleanup;
      this.register(cleanup);
    }
    this.registerEvent(this.app.workspace.on("file-open", () => {
      const before = this.sourcePath;
      this.sourceFile();
      if (before !== this.sourcePath) {
        this.page = 0;
        void this.render();
      }
    }));
    await this.render();
  }
  async onClose() {
    this.closed = true;
    this.renderToken++;
    if (this.renderTimer !== null) window.clearTimeout(this.renderTimer);
    if (this.searchTimer !== null) window.clearTimeout(this.searchTimer);
    this.renderTimer = this.searchTimer = null;
    this.cardCache = null;
    this.viewportCleanup?.();
    this.viewportCleanup = null;
    if (this.cardComponent) {
      this.removeChild(this.cardComponent);
      this.cardComponent = null;
    }
  }
  syncViewport() {
    if (this.closed || !import_obsidian14.Platform.isMobile) return;
    const root = this.containerEl.children[1] ?? this.containerEl;
    const viewport = root.ownerDocument.defaultView?.visualViewport;
    if (!viewport) return;
    const available = Math.max(0, viewport.offsetTop + viewport.height - root.getBoundingClientRect().top);
    root.style.setProperty("--yh-ov-available-height", `${available}px`);
    root.toggleClass("is-short", available < 500);
  }
  sourceFile() {
    const active = this.app.workspace.getActiveFile();
    this.setSourceFile(active);
    const file = this.sourcePath ? this.app.vault.getAbstractFileByPath(this.sourcePath) : null;
    return file instanceof import_obsidian14.TFile ? file : null;
  }
  async loadCards(file, token) {
    const key = `${this.plugin.store.version}:${this.annotationScope}:${file?.path ?? ""}`;
    if (this.cardCache?.key === key) return this.cardCache;
    const documents = this.annotationScope === "all" ? await this.plugin.store.getIndexedDocuments(() => this.closed || token !== void 0 && this.renderToken !== token) : file ? [await this.plugin.store.getDocument(file)] : [];
    const result = { key, documents, cards: documents.flatMap((document2) => this.buildCards(document2)) };
    if (!this.closed && (token === void 0 || token === this.renderToken) && documents.length <= 64 && result.cards.length <= 2e3 && key === `${this.plugin.store.version}:${this.annotationScope}:${this.sourceFile()?.path ?? ""}`) this.cardCache = result;
    return result;
  }
  refreshChapterReview(path) {
    if (this.sourcePath === path && this.annotationScope === "current" && path.toLowerCase().endsWith(".epub")) {
      this.requestRender();
    }
  }
  refreshSource(path) {
    if (path && this.annotationScope === "current" && path !== this.sourcePath) return;
    this.cardCache = null;
    this.requestRender();
  }
  requestRender() {
    if (this.closed) return;
    if (this.renderTimer !== null) {
      window.clearTimeout(this.renderTimer);
    }
    this.renderTimer = window.setTimeout(() => {
      this.renderTimer = null;
      void this.refreshList();
    }, 0);
  }
  async render() {
    if (this.closed) return;
    const token = ++this.renderToken;
    const container = this.containerEl.children[1] ?? this.containerEl;
    const file = this.sourceFile();
    const { documents, cards: rawCards } = await this.loadCards(file, token);
    if (token !== this.renderToken || this.closed || this.sourceFile()?.path !== file?.path) return;
    if (this.searchTimer !== null) {
      window.clearTimeout(this.searchTimer);
      this.searchTimer = null;
    }
    if (this.cardComponent) {
      this.removeChild(this.cardComponent);
      this.cardComponent = null;
    }
    container.empty();
    container.addClass("yh-overview");
    container.dataset.sourcePath = file?.path ?? "";
    this.renderHeader(container, file);
    container.toggleClass("yh-touch", import_obsidian14.Platform.isMobile);
    if (file && this.annotationScope === "current") container.createDiv({ cls: "yh-ov-source-context", text: file.name, attr: { title: file.path } });
    if (this.annotationScope === "current" && !file) {
      this.renderControls(container, []);
      container.createDiv({ cls: "yh-empty", text: "\u8BF7\u5148\u6253\u5F00\u5E93\u5185\u7684 Markdown\u3001PDF \u6216\u7535\u5B50\u4E66\u3002" });
      this.renderExportFooter(container, null);
      return;
    }
    this.renderControls(container, rawCards);
    const cards = this.filterCards(rawCards);
    const highlightCount = rawCards.filter((card) => card.kind === "highlight" && !card.orphaned).length;
    const noteCount = rawCards.filter((card) => card.note && !card.orphaned).length;
    const scopeLabel = this.annotationScope === "all" ? `${documents.length} \u4E2A\u6587\u4EF6${this.plugin.store.skippedSources ? ` \xB7 \u8DF3\u8FC7 ${this.plugin.store.skippedSources}` : ""}` : "\u5F53\u524D\u6587\u4EF6";
    container.createDiv({ cls: "yh-ov-count", text: `${scopeLabel} \xB7 ${highlightCount} \u9AD8\u4EAE \xB7 ${noteCount} \u7B14\u8BB0 \xB7 ${this.chapter ? "\u7AE0\u8282\u5185 " : "\u7B5B\u9009 "}${cards.length}` });
    const list = container.createDiv({ cls: "yh-ov-list" });
    this.renderPage(list, cards);
    this.renderExportFooter(container, this.annotationScope === "current" ? file : null);
    this.syncViewport();
  }
  /**
   * 只刷新卡片列表（不重建搜索框等控件），用于搜索输入时保持焦点。
   */
  async refreshList() {
    if (this.closed) return;
    const root = this.containerEl.children[1] ?? this.containerEl;
    const list = root.querySelector(".yh-ov-list");
    if (!list) {
      await this.render();
      return;
    }
    const file = this.sourceFile();
    if (root.dataset.sourcePath !== (file?.path ?? "")) {
      this.page = 0;
      await this.render();
      return;
    }
    if (this.annotationScope === "current" && !file) {
      await this.render();
      return;
    }
    const token = ++this.renderToken;
    const { documents, cards: rawCards } = await this.loadCards(file, token);
    if (this.closed || token !== this.renderToken || this.sourceFile()?.path !== file?.path) return;
    const tagSelect = root.querySelector(".yh-ov-tag-filter");
    if (tagSelect) this.updateTagOptions(tagSelect, rawCards);
    this.updateChapterOptions(root, rawCards);
    const cards = this.filterCards(rawCards);
    const scrollTop = list.scrollTop;
    this.renderPage(list, cards);
    list.scrollTop = scrollTop;
    const countEl = root.querySelector(".yh-ov-count");
    if (countEl) {
      const highlightCount = rawCards.filter((card) => card.kind === "highlight" && !card.orphaned).length;
      const noteCount = rawCards.filter((card) => card.note && !card.orphaned).length;
      const scopeLabel = this.annotationScope === "all" ? `${documents.length} \u4E2A\u6587\u4EF6${this.plugin.store.skippedSources ? ` \xB7 \u8DF3\u8FC7 ${this.plugin.store.skippedSources}` : ""}` : "\u5F53\u524D\u6587\u4EF6";
      countEl.textContent = `${scopeLabel} \xB7 ${highlightCount} \u9AD8\u4EAE \xB7 ${noteCount} \u7B14\u8BB0 \xB7 ${this.chapter ? "\u7AE0\u8282\u5185 " : "\u7B5B\u9009 "}${cards.length}`;
    }
  }
  renderPage(list, cards) {
    if (this.cardComponent) this.removeChild(this.cardComponent);
    this.cardComponent = this.addChild(new import_obsidian14.Component());
    this.page = Math.min(this.page, Math.max(0, Math.ceil(cards.length / this.pageSize) - 1));
    list.empty();
    for (const card of cards.slice(this.page * this.pageSize, (this.page + 1) * this.pageSize)) this.renderCard(list, card);
    if (!cards.length) {
      const filtered = this.query || this.chapter || this.type !== "all" || this.color !== "all" || this.tag !== ALL_TAGS_FILTER;
      const empty = list.createDiv({ cls: "yh-empty", text: filtered ? "\u6CA1\u6709\u5339\u914D\u7684\u6279\u6CE8" : "\u6682\u65E0\u6279\u6CE8" });
      if (filtered) empty.createEl("button", { text: "\u6E05\u7A7A\u7B5B\u9009" }).onclick = () => {
        this.query = this.chapter = "";
        this.color = this.type = "all";
        this.tag = ALL_TAGS_FILTER;
        this.page = 0;
        void this.render();
      };
    }
    const root = list.parentElement;
    let pager = root.querySelector(".yh-ov-pagination");
    if (!pager) {
      pager = root.createDiv({ cls: "yh-ov-pagination" });
      list.after(pager);
    }
    pager.empty();
    pager.hidden = cards.length <= this.pageSize;
    const previous = pager.createEl("button", { cls: "yh-icon-btn", attr: { type: "button", title: "\u4E0A\u4E00\u9875\u6279\u6CE8", "aria-label": "\u4E0A\u4E00\u9875\u6279\u6CE8" } });
    (0, import_obsidian14.setIcon)(previous, "chevron-left");
    previous.disabled = this.page === 0;
    pager.createSpan({ text: `${cards.length ? this.page * this.pageSize + 1 : 0}\u2013${Math.min(cards.length, (this.page + 1) * this.pageSize)} / ${cards.length}`, attr: { "aria-live": "polite" } });
    const next = pager.createEl("button", { cls: "yh-icon-btn", attr: { type: "button", title: "\u4E0B\u4E00\u9875\u6279\u6CE8", "aria-label": "\u4E0B\u4E00\u9875\u6279\u6CE8" } });
    (0, import_obsidian14.setIcon)(next, "chevron-right");
    next.disabled = (this.page + 1) * this.pageSize >= cards.length;
    previous.onclick = () => {
      this.page--;
      this.renderPage(list, cards);
      list.scrollTop = 0;
    };
    next.onclick = () => {
      this.page++;
      this.renderPage(list, cards);
      list.scrollTop = 0;
    };
  }
  buildCards(document2) {
    const conflicts = conflictingIds(document2);
    const md = associate(document2.highlights, document2.comments, conflicts);
    const pdf = associate(document2.pdfHighlights, document2.pdfComments, conflicts);
    const epub = associate(document2.epubHighlights, document2.epubComments, conflicts);
    const cards = [];
    for (const highlight of document2.highlights) {
      const note = md.primary.get(highlight.id) ?? null;
      cards.push({
        id: highlight.id,
        kind: "highlight",
        mode: "md",
        sourcePath: document2.filePath,
        color: highlight.color,
        text: highlight.anchor.selectedText,
        content: note?.content ?? "",
        createdAt: highlight.createdAt,
        startOffset: highlight.anchor.startOffset,
        pageNumber: null,
        orphaned: highlight.orphaned || note?.orphaned,
        isCode: isCodeAnchor(highlight.anchor),
        highlight,
        note
      });
    }
    for (const highlight of document2.pdfHighlights) {
      const note = pdf.primary.get(highlight.id) ?? null;
      cards.push({
        id: highlight.id,
        kind: "highlight",
        mode: "pdf",
        sourcePath: document2.filePath,
        color: highlight.color,
        text: highlight.anchor.selectedText,
        content: note?.content ?? "",
        createdAt: highlight.createdAt,
        startOffset: Number.MAX_SAFE_INTEGER,
        pageNumber: highlight.anchor.pageNumber,
        orphaned: highlight.orphaned || note?.orphaned,
        isCode: false,
        highlight,
        note
      });
    }
    for (const highlight of document2.epubHighlights) {
      const note = epub.primary.get(highlight.id) ?? null;
      cards.push({
        id: highlight.id,
        kind: "highlight",
        mode: "epub",
        sourcePath: document2.filePath,
        color: highlight.color,
        text: highlight.anchor.selectedText,
        content: note?.note ?? "",
        createdAt: highlight.createdAt,
        startOffset: Number.MAX_SAFE_INTEGER,
        pageNumber: null,
        cfiRange: highlight.anchor.cfiRange,
        chapter: highlight.anchor.chapter,
        orphaned: highlight.orphaned || note?.orphaned,
        isCode: false,
        highlight,
        note
      });
    }
    for (const note of md.remaining) {
      cards.push({
        id: note.id,
        kind: "note",
        mode: "md",
        sourcePath: document2.filePath,
        color: note.color,
        text: note.anchor.selectedText,
        content: note.content,
        createdAt: note.createdAt,
        startOffset: note.anchor.startOffset,
        pageNumber: null,
        orphaned: note.orphaned,
        isCode: isCodeAnchor(note.anchor),
        highlight: null,
        note
      });
    }
    for (const note of pdf.remaining) {
      cards.push({
        id: note.id,
        kind: "note",
        mode: "pdf",
        sourcePath: document2.filePath,
        color: note.color,
        text: note.anchor.selectedText,
        content: note.content,
        createdAt: note.createdAt,
        startOffset: Number.MAX_SAFE_INTEGER,
        pageNumber: note.anchor.pageNumber,
        orphaned: note.orphaned,
        isCode: false,
        highlight: null,
        note
      });
    }
    for (const note of epub.remaining) {
      cards.push({
        id: note.id,
        kind: "note",
        mode: "epub",
        sourcePath: document2.filePath,
        color: note.color,
        text: note.anchor.selectedText,
        content: note.note,
        createdAt: note.createdAt,
        startOffset: Number.MAX_SAFE_INTEGER,
        pageNumber: null,
        cfiRange: note.anchor.cfiRange,
        chapter: note.anchor.chapter,
        orphaned: note.orphaned,
        isCode: false,
        highlight: null,
        note
      });
    }
    for (const card of cards) this.cardSources.set(card, document2);
    return cards;
  }
  renderHeader(container, file) {
    const header = container.createDiv({ cls: "yh-ov-head" });
    header.createSpan({ cls: "yh-ov-title", text: "\u58A8\u5149\u6279\u6CE8" });
    const actions = header.createDiv({ cls: "yh-ov-head-actions" });
    if (file && isReadingNoteSource(file)) {
      const notebook = actions.createEl("button", { cls: "yh-icon-btn", attr: { title: "\u6253\u5F00\u9605\u8BFB\u7B14\u8BB0", "aria-label": "\u6253\u5F00\u9605\u8BFB\u7B14\u8BB0" } });
      (0, import_obsidian14.setIcon)(notebook, "book-open");
      notebook.onclick = () => {
        void this.plugin.openCurrentReadingNote(file);
      };
      const fileMenu = actions.createEl("button", {
        cls: "yh-icon-btn",
        attr: { type: "button", title: "\u5F53\u524D\u6587\u4EF6", "aria-label": "\u5F53\u524D\u6587\u4EF6\u83DC\u5355" }
      });
      (0, import_obsidian14.setIcon)(fileMenu, "more-vertical");
      fileMenu.addEventListener("click", (event) => {
        const menu = new import_obsidian14.Menu();
        menu.addItem((item) => item.setTitle("\u786E\u8BA4\u5F53\u524D\u9605\u8BFB\u7B14\u8BB0\u7ED1\u5B9A").setIcon("link").onClick(() => {
          void this.plugin.confirmCurrentReadingNoteBinding(file);
        }));
        menu.showAtMouseEvent(event);
      });
    }
    const refresh = actions.createEl("button", {
      cls: "yh-icon-btn yh-ov-refresh",
      attr: { type: "button", title: "Refresh", "aria-label": "Refresh annotations" }
    });
    (0, import_obsidian14.setIcon)(refresh, "refresh-cw");
    refresh.addEventListener("click", () => {
      this.cardCache = null;
      void this.refreshList().catch(() => new import_obsidian14.Notice("\u65E0\u6CD5\u5237\u65B0\u6279\u6CE8\uFF0C\u8BF7\u6838\u5BF9\u6765\u6E90\u53CA\u5907\u4EFD\u3002"));
    });
    const close = actions.createEl("button", {
      cls: "yh-icon-btn yh-ov-close",
      attr: { type: "button", title: "Close panel", "aria-label": "Close panel" }
    });
    (0, import_obsidian14.setIcon)(close, "x");
    close.addEventListener("click", () => {
      if (import_obsidian14.Platform.isMobile) this.app.workspace.rightSplit.collapse();
      else void this.leaf.detach();
    });
  }
  renderControls(container, cards) {
    const searchRow = container.createDiv({ cls: "yh-ov-search-row" });
    const search2 = searchRow.createEl("input", {
      cls: "yh-ov-search",
      attr: { type: "search", placeholder: "\u641C\u7D22\u6279\u6CE8...", "aria-label": "\u641C\u7D22\u6279\u6CE8" }
    });
    search2.value = this.query;
    search2.addEventListener("input", () => {
      this.query = search2.value;
      this.page = 0;
      if (this.searchTimer !== null) {
        window.clearTimeout(this.searchTimer);
      }
      this.searchTimer = window.setTimeout(() => {
        this.searchTimer = null;
        void this.refreshList();
      }, 200);
    });
    const scope = searchRow.createEl("select", { cls: "yh-filter-select", attr: { "aria-label": "\u6279\u6CE8\u8303\u56F4" } });
    scope.createEl("option", { text: "\u5F53\u524D\u6587\u4EF6", value: "current" });
    scope.createEl("option", { text: "\u5168\u5E93", value: "all" });
    scope.value = this.annotationScope;
    scope.addEventListener("change", async () => {
      this.annotationScope = scope.value;
      this.page = 0;
      await this.render();
    });
    const tag = searchRow.createEl("select", { cls: "yh-filter-select yh-ov-tag-filter", attr: { title: "\u6309\u6807\u7B7E\u7B5B\u9009", "aria-label": "\u6309\u6807\u7B7E\u7B5B\u9009" } });
    this.updateTagOptions(tag, cards);
    tag.addEventListener("change", async () => {
      this.tag = tag.value;
      this.page = 0;
      await this.refreshList();
    });
    const filterButton = searchRow.createEl("button", {
      cls: "yh-icon-btn",
      attr: { type: "button", title: "\u7B5B\u9009", "aria-label": "\u5C55\u5F00\u6216\u6536\u8D77\u7B5B\u9009" }
    });
    (0, import_obsidian14.setIcon)(filterButton, "filter");
    filterButton.toggleClass("is-active", this.filtersOpen || !!this.chapter);
    filterButton.setAttribute("aria-expanded", String(this.filtersOpen));
    const filterRow = container.createDiv({ cls: "yh-ov-filter-row" });
    filterRow.toggleClass("is-open", this.filtersOpen);
    container.toggleClass("has-filters", this.filtersOpen);
    filterButton.addEventListener("click", () => {
      this.filtersOpen = !this.filtersOpen;
      filterRow.toggleClass("is-open", this.filtersOpen);
      container.toggleClass("has-filters", this.filtersOpen);
      filterButton.toggleClass("is-active", this.filtersOpen || !!this.chapter);
      filterButton.setAttribute("aria-expanded", String(this.filtersOpen));
    });
    const color = filterRow.createEl("select", { cls: "yh-filter-select" });
    color.createEl("option", { text: "\u5168\u90E8\u989C\u8272", value: "all" });
    for (const item of ANNOTATION_COLORS) {
      color.createEl("option", { text: COLOR_LABELS[item], value: item });
    }
    color.value = this.color;
    color.addEventListener("change", async () => {
      this.color = color.value;
      this.page = 0;
      await this.refreshList();
    });
    const type = filterRow.createEl("select", { cls: "yh-filter-select", attr: { "aria-label": "\u6279\u6CE8\u7C7B\u578B" } });
    type.createEl("option", { text: "\u5168\u90E8\u7C7B\u578B", value: "all" });
    type.createEl("option", { text: "\u9AD8\u4EAE", value: "highlight" });
    type.createEl("option", { text: "\u7B14\u8BB0", value: "note" });
    type.createEl("option", { text: "\u5DF2\u5931\u8054", value: "orphaned" });
    type.value = this.type;
    type.addEventListener("change", async () => {
      this.type = type.value;
      this.page = 0;
      await this.refreshList();
    });
    const sort = filterRow.createEl("select", { cls: "yh-filter-select" });
    const sortOptions = { document: "\u6587\u6863\u987A\u5E8F", newest: "\u6700\u65B0\u4F18\u5148", oldest: "\u6700\u65E9\u4F18\u5148" };
    for (const item of ["document", "newest", "oldest"]) {
      sort.createEl("option", { text: sortOptions[item], value: item });
    }
    sort.value = this.sort;
    sort.addEventListener("change", async () => {
      this.sort = sort.value;
      this.page = 0;
      await this.refreshList();
    });
    const exportFormat = filterRow.createEl("select", { cls: "yh-filter-select" });
    exportFormat.createEl("option", { text: "\u9ED8\u8BA4\u6458\u8981", value: "summary" });
    exportFormat.createEl("option", { text: "\u6309\u989C\u8272\u5206\u7EC4", value: "by-color" });
    exportFormat.createEl("option", { text: "\u53EA\u5BFC\u51FA\u7B14\u8BB0", value: "notes-only" });
    this.updateChapterOptions(container, cards);
    const health = filterRow.createEl("button", { cls: "yh-health-action", text: "\u6279\u6CE8\u5065\u5EB7\u68C0\u67E5", attr: { type: "button" } });
    health.onclick = () => this.plugin.showAnnotationHealth();
    exportFormat.value = this.exportFormat;
    exportFormat.addEventListener("change", async () => {
      this.exportFormat = exportFormat.value;
      await this.render();
    });
  }
  updateChapterOptions(root, cards) {
    const source = this.sourcePath;
    let select = root.querySelector(".yh-review-chapter");
    this.chapterKeys.clear();
    if (this.annotationScope !== "current" || !source?.toLowerCase().endsWith(".epub")) {
      this.chapter = "";
      select?.remove();
      return;
    }
    const reader = this.plugin.chapterReader(source);
    const counts = /* @__PURE__ */ new Map();
    for (const card of cards) {
      if (card.mode !== "epub") continue;
      const section = reader?.reviewChapter(card.cfiRange ?? "");
      const key = section?.key ?? "";
      this.chapterKeys.set(card.id, key);
      const group = counts.get(key) ?? { label: section?.label ?? "\u672A\u5B9A\u4F4D", count: 0 };
      group.count++;
      counts.set(key, group);
    }
    if (!select) {
      select = root.querySelector(".yh-ov-filter-row").createEl("select", { cls: "yh-filter-select yh-review-chapter", attr: { "aria-label": "\u7AE0\u8282\u56DE\u987E" } });
      select.addEventListener("change", () => {
        this.chapter = select.value;
        root.querySelector(".yh-ov-search-row button")?.toggleClass("is-active", !!this.chapter || this.filtersOpen);
        this.page = 0;
        void this.refreshList();
      });
    }
    const options = [["", "\u5168\u90E8\u7AE0\u8282\uFF08" + this.chapterKeys.size + "\uFF09"]];
    for (const [key, group] of [...counts].sort((a3, b3) => a3[1].label.localeCompare(b3[1].label, "zh", { numeric: true }))) {
      options.push(["chapter:" + key, group.label + "\uFF08" + group.count + "\uFF09"]);
    }
    if (this.chapter && !options.some(([key]) => key === this.chapter)) options.push([this.chapter, "\u5F53\u524D\u7AE0\u8282\uFF080\uFF09"]);
    const signature = JSON.stringify(options);
    if (select.dataset.options !== signature) {
      select.empty();
      for (const [value, text2] of options) select.createEl("option", { value, text: text2 });
      select.dataset.options = signature;
    }
    select.value = this.chapter;
  }
  updateTagOptions(select, cards) {
    const tags = this.availableTags(cards);
    if (this.tag !== ALL_TAGS_FILTER && this.tag !== UNTAGGED_FILTER && !tags.some((tag) => tag.id === this.tag)) this.tag = ALL_TAGS_FILTER;
    const options = [{ id: ALL_TAGS_FILTER, name: "\u5168\u90E8\u6807\u7B7E" }, { id: UNTAGGED_FILTER, name: "\u672A\u5206\u7C7B" }, ...tags.map((tag) => ({ id: tag.id, name: `${tag.name}${tag.unavailable ? "\uFF08\u5DF2\u505C\u7528\uFF09" : ""}` }))];
    if (Array.from(select.options).map((option) => `${option.value}:${option.text}`).join("|") !== options.map((option) => `${option.id}:${option.name}`).join("|")) {
      select.empty();
      for (const option of options) select.createEl("option", { value: option.id, text: option.name });
    }
    select.value = this.tag;
  }
  renderCard(list, cardData) {
    const file = this.fileForCard(cardData);
    const card = list.createDiv({
      cls: `yh-ov-card yh-ov-card--${cardData.color}`,
      attr: this.cardAttributes(cardData)
    });
    card.toggleClass("is-orphaned", !!cardData.orphaned);
    const head = card.createDiv({ cls: "yh-ov-card-head" });
    head.createSpan({ cls: `yh-ov-label yh-label--${cardData.color}`, text: COLOR_LABELS[cardData.color] });
    const location2 = head.createEl("button", { cls: "yh-ov-location", text: cardData.mode === "epub" ? cardData.chapter?.trim() || "EPUB" : cardData.pageNumber ? "\u7B2C " + cardData.pageNumber + " \u9875" : "Markdown" });
    location2.disabled = !file;
    if (cardData.orphaned) head.createSpan({ cls: "yh-health-warning", text: "\u5DF2\u5931\u8054" });
    const resolvedTag = this.cardTag(cardData);
    const tag = head.createSpan({ cls: "yh-ov-tag", text: resolvedTag?.name ?? "\u672A\u5206\u7C7B" });
    if (resolvedTag) {
      tag.dataset.tagId = resolvedTag.id;
      if (resolvedTag.unavailable) {
        tag.addClass("is-unavailable");
      }
      tag.empty();
      const icon = tag.createSpan({ cls: "yh-ov-tag-icon" });
      (0, import_obsidian14.setIcon)(icon, resolvedTag.icon);
      tag.createSpan({ text: resolvedTag.name });
    }
    head.createSpan({ cls: "yh-ov-time", text: formatTime(cardData.createdAt) });
    const quote = card.createDiv({ cls: "yh-ov-quote" });
    quote.textContent = cardData.text;
    quote.toggleClass("is-code", cardData.isCode || isCodeLikeText(cardData.text));
    this.addExpandToggle(quote, card);
    if (cardData.content) {
      const content = card.createDiv({ cls: "yh-ov-content" });
      void import_obsidian14.MarkdownRenderer.render(this.app, cardData.content, content, cardData.sourcePath, this.cardComponent ?? this).then(() => {
        this.addExpandToggle(content, card);
      });
    }
    if (this.annotationScope === "all") card.createDiv({ cls: "yh-ov-source", text: cardData.sourcePath });
    const actions = card.createDiv({ cls: "yh-ov-actions" });
    if (cardData.note) {
      const edit2 = actions.createEl("button", {
        cls: "yh-ov-btn yh-ov-btn--icon",
        attr: { type: "button", title: "\u7F16\u8F91\u7B14\u8BB0", "data-action": "edit-note" }
      });
      (0, import_obsidian14.setIcon)(edit2, "pencil");
      edit2.disabled = !file;
      edit2.addEventListener("click", () => {
        if (file) {
          this.openInlineEditor(card, file, cardData, cardData.content);
        }
      });
    } else if (cardData.highlight) {
      const addNote = actions.createEl("button", {
        cls: "yh-ov-btn",
        text: "\u6DFB\u52A0\u7B14\u8BB0",
        attr: { type: "button", "data-action": "add-note" }
      });
      addNote.disabled = !file;
      addNote.addEventListener("click", () => {
        if (file) {
          addNote.addClass("hidden");
          this.openInlineEditor(card, file, cardData, "");
        }
      });
    }
    const jump = actions.createEl("button", {
      cls: "yh-ov-btn",
      text: "\u8DF3\u8F6C",
      attr: { type: "button", "data-action": "jump" }
    });
    const repair = cardData.mode === "md" && cardData.orphaned;
    if (repair) jump.setText("\u91CD\u65B0\u5B9A\u4F4D");
    jump.disabled = !file;
    jump.addEventListener("click", () => {
      if (file) {
        if (repair) {
          this.plugin.repair.start(file, cardData.id);
          if (import_obsidian14.Platform.isMobile) this.app.workspace.rightSplit.collapse();
          return;
        }
        this.jumpTo(file, cardData.startOffset, cardData.pageNumber, cardData.mode, cardData.cfiRange);
      }
    });
    location2.onclick = () => jump.click();
    if (repair) location2.setText("\u91CD\u65B0\u5B9A\u4F4D");
    if (!cardData.text) quote.hidden = true;
    if (file && cardData.text) {
      quote.tabIndex = 0;
      quote.setAttribute("role", "button");
      quote.setAttribute("title", jump.textContent ?? "\u8DF3\u8F6C");
      let press = null;
      quote.onpointerdown = (event) => {
        press = event;
      };
      quote.onpointercancel = () => {
        press = null;
      };
      quote.onkeydown = (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          jump.click();
        }
      };
      quote.onclick = (event) => {
        if (event.target !== quote || quote.ownerDocument.getSelection()?.isCollapsed === false) return;
        if (event.detail && (!press || event.timeStamp - press.timeStamp > 450 || Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > 8)) return;
        jump.click();
      };
    }
    const more = (import_obsidian14.Platform.isMobile ? head : actions).createEl("button", {
      cls: "yh-ov-btn yh-ov-btn--icon",
      attr: { type: "button", title: "More annotation actions", "aria-label": "More annotation actions" }
    });
    (0, import_obsidian14.setIcon)(more, "ellipsis");
    more.disabled = !file;
    const show = (position) => {
      if (file) this.openCardMenu(file, cardData, position, actions, more);
    };
    more.addEventListener("click", () => {
      if (file) {
        const rect = more.getBoundingClientRect();
        show({ x: rect.right, y: rect.bottom });
      }
    });
    card.addEventListener("contextmenu", (event) => {
      if (!file) {
        return;
      }
      if (event.target === quote && (import_obsidian14.Platform.isMobile || !quote.ownerDocument.getSelection()?.isCollapsed)) return;
      event.preventDefault();
      show(event);
    });
    const edit = card.createDiv({ cls: "yh-ov-edit hidden" });
    const tagSelect = edit.createEl("select", { cls: "yh-ov-tag-select", attr: { "aria-label": "\u7B14\u8BB0\u6807\u7B7E" } });
    tagSelect.addClass("hidden");
    const textarea = edit.createEl("textarea", {
      cls: "yh-ov-textarea",
      attr: { placeholder: "\u5199\u4E0B\u4F60\u7684\u60F3\u6CD5..." }
    });
    const editActions = edit.createDiv({ cls: "yh-ov-edit-actions" });
    editActions.createEl("button", { cls: "yh-ov-save", text: "\u4FDD\u5B58", attr: { type: "button" } });
    editActions.createEl("button", { cls: "yh-ov-cancel", text: "\u53D6\u6D88", attr: { type: "button" } });
  }
  cardAttributes(card) {
    const attrs = { "data-id": card.id, "data-source-path": card.sourcePath };
    if (card.highlight) {
      attrs["data-highlight-id"] = card.highlight.id;
    }
    if (card.note) {
      attrs["data-note-id"] = card.note.id;
    }
    return attrs;
  }
  availableTags(cards) {
    const tags = /* @__PURE__ */ new Map();
    for (const definition of this.plugin.settings.annotationTags) {
      if (definition.enabled) {
        tags.set(definition.id, { ...definition, unavailable: false });
      }
    }
    for (const card of cards) {
      const tag = this.cardTag(card);
      if (tag) {
        tags.set(tag.id, tag);
      }
    }
    return [...tags.values()].sort((left, right) => {
      const leftOrder = this.plugin.settings.annotationTags.findIndex((tag) => tag.id === left.id);
      const rightOrder = this.plugin.settings.annotationTags.findIndex((tag) => tag.id === right.id);
      return (leftOrder < 0 ? Number.MAX_SAFE_INTEGER : leftOrder) - (rightOrder < 0 ? Number.MAX_SAFE_INTEGER : rightOrder) || left.name.localeCompare(right.name);
    });
  }
  openCardMenu(file, card, position, actions, trigger) {
    const menu = new import_obsidian14.Menu();
    menu.onHide?.(() => trigger.focus({ preventScroll: true }));
    if (import_obsidian14.Platform.isMobile) {
      const jump = actions.querySelector('[data-action="jump"]');
      menu.addItem((item) => item.setTitle(jump?.textContent ?? "\u8DF3\u8F6C").setIcon("locate").onClick(() => jump?.click()));
      menu.addItem((item) => item.setTitle(card.note ? "\u7F16\u8F91\u7B14\u8BB0" : "\u6DFB\u52A0\u7B14\u8BB0").setIcon("pencil").onClick(() => actions.querySelector('[data-action="add-note"],[data-action="edit-note"]')?.click()));
    }
    const targetId = card.highlight?.id ?? card.note?.id ?? card.id;
    menu.addItem((item) => {
      item.setTitle("Copy annotation link").setIcon("link").onClick(() => {
        void this.plugin.copyAnnotationLink(card.sourcePath, targetId);
      });
    });
    const labels = { pair: "\u5220\u9664\u9AD8\u4EAE\u548C\u5173\u8054\u6279\u6CE8", highlight: "\u4EC5\u5220\u9664\u9AD8\u4EAE", note: "\u4EC5\u5220\u9664\u6B64\u6761\u6279\u6CE8" };
    const source = this.cardSources.get(card);
    try {
      const choices = source ? deletionChoices(source, card.mode, card.highlight?.id ?? null, card.note?.id ?? null) : [];
      for (const intent of choices) {
        menu.addItem((item) => item.setTitle(labels[intent.scope]).setIcon("trash-2").onClick(() => {
          void this.deleteCard(file, card, intent);
        }));
      }
      if (!choices.length) new import_obsidian14.Notice("\u5173\u8054\u5173\u7CFB\u4E0D\u660E\u786E\uFF0C\u8BF7\u5237\u65B0\u5E76\u6838\u5BF9\u6279\u6CE8\u3002");
    } catch {
      new import_obsidian14.Notice("\u6279\u6CE8\u7F16\u53F7\u6216\u5173\u8054\u5F02\u5E38\uFF0C\u5DF2\u505C\u6B62\u5220\u9664\u3002\u8BF7\u5237\u65B0\u6838\u5BF9\u3002");
    }
    if (position instanceof MouseEvent) {
      menu.showAtMouseEvent(position);
    } else {
      menu.showAtPosition(position);
    }
  }
  openInlineEditor(card, file, cardData, initialValue) {
    const edit = card.querySelector(".yh-ov-edit");
    const tagSelect = card.querySelector(".yh-ov-tag-select");
    const textarea = card.querySelector(".yh-ov-textarea");
    const save = card.querySelector(".yh-ov-save");
    const cancel = card.querySelector(".yh-ov-cancel");
    const addNote = card.querySelector('[data-action="add-note"]');
    if (!edit || !textarea || !save || !cancel || !tagSelect) {
      return;
    }
    tagSelect.empty();
    const currentTag = this.cardTag(cardData);
    const selectableTags = this.plugin.settings.annotationTags.filter((tag) => tag.enabled || tag.id === currentTag?.id);
    for (const tag of selectableTags) {
      const suffix = tag.enabled ? "" : "\uFF08\u5DF2\u505C\u7528\uFF09";
      tagSelect.createEl("option", { text: `${tag.name}${suffix}`, value: tag.id });
    }
    tagSelect.value = currentTag?.id && selectableTags.some((tag) => tag.id === currentTag.id) ? currentTag.id : selectableTags[0]?.id ?? "";
    tagSelect.toggleClass("hidden", selectableTags.length === 0);
    textarea.value = initialValue;
    edit.removeClass("hidden");
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    const saveContent = async () => {
      await this.saveCardContent(file, cardData, textarea.value, tagSelect.value);
      await this.plugin.refreshAnnotations(file);
    };
    save.onclick = () => {
      void saveContent();
    };
    cancel.onclick = () => {
      textarea.value = initialValue;
      edit.addClass("hidden");
      addNote?.removeClass("hidden");
    };
    textarea.onkeydown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void saveContent();
      }
      if (event.key === "Escape") {
        textarea.value = initialValue;
        edit.addClass("hidden");
        addNote?.removeClass("hidden");
      }
    };
  }
  addExpandToggle(contentEl, wrapperEl) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const lineHeight = parseFloat(getComputedStyle(contentEl).lineHeight);
        const threshold = lineHeight * 3 + 10;
        if (contentEl.scrollHeight <= threshold + 2) {
          return;
        }
        const button = document.createElement("span");
        button.className = "yh-ov-expand-btn";
        button.textContent = "\u5C55\u5F00";
        button.tabIndex = 0;
        button.setAttribute("role", "button");
        contentEl.insertAdjacentElement("afterend", button);
        const toggle = () => {
          const expanded = contentEl.hasClass("expanded");
          contentEl.toggleClass("expanded", !expanded);
          button.setText(expanded ? "\u5C55\u5F00" : "\u6536\u8D77");
        };
        button.addEventListener("click", toggle);
        button.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            toggle();
          }
        });
      });
    });
  }
  async saveCardContent(file, card, content, tagId) {
    const tag = this.plugin.settings.annotationTags.find((item) => item.id === tagId);
    const tagFields = tag ? { tagId: tag.id, tagLabelSnapshot: tag.name } : {};
    if (card.note && card.mode === "pdf") {
      await this.plugin.store.updatePdfComment(file, {
        ...card.note,
        content,
        ...tagFields,
        title: tag ? legacyTitleForTag(tag.id) ?? card.note.title : card.note.title,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }, card.note);
      return;
    }
    if (card.note && card.mode === "md") {
      await this.plugin.store.updateComment(file, {
        ...card.note,
        content,
        ...tagFields,
        title: tag ? legacyTitleForTag(tag.id) ?? card.note.title : card.note.title,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }, card.note);
      return;
    }
    if (card.note && card.mode === "epub") {
      await this.plugin.store.updateEpubComment(file, {
        ...card.note,
        note: content,
        ...tagFields,
        noteType: tag ? legacyNoteTypeForTag(tag.id) ?? card.note.noteType : card.note.noteType,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }, card.note);
      return;
    }
    if (card.highlight && card.mode === "pdf") {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const highlight = card.highlight;
      await this.plugin.store.addPdfComment(file, {
        id: crypto.randomUUID(),
        highlightId: highlight.id,
        anchor: highlight.anchor,
        content,
        ...tagFields,
        title: tag ? legacyTitleForTag(tag.id) : void 0,
        color: highlight.color,
        position: { offsetX: 20, offsetY: 0 },
        collapsed: false,
        author: this.plugin.settings.defaultAuthor,
        createdAt: now,
        updatedAt: now,
        replies: [],
        resolved: false
      });
      return;
    }
    if (card.highlight && card.mode === "md") {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const highlight = card.highlight;
      await this.plugin.store.addComment(file, {
        id: crypto.randomUUID(),
        highlightId: highlight.id,
        anchor: highlight.anchor,
        content,
        ...tagFields,
        title: tag ? legacyTitleForTag(tag.id) : void 0,
        color: highlight.color,
        position: { offsetX: 20, offsetY: 0 },
        collapsed: false,
        author: this.plugin.settings.defaultAuthor,
        createdAt: now,
        updatedAt: now,
        replies: [],
        resolved: false
      });
      return;
    }
    if (card.highlight && card.mode === "epub") {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const highlight = card.highlight;
      await this.plugin.store.addEpubComment(file, {
        id: crypto.randomUUID(),
        type: "epub-comment",
        color: highlight.color,
        style: highlight.style,
        anchor: highlight.anchor,
        note: content,
        ...tagFields,
        noteType: tag ? legacyNoteTypeForTag(tag.id) : void 0,
        createdAt: now,
        collapsed: false,
        author: this.plugin.settings.defaultAuthor,
        updatedAt: now,
        replies: [],
        resolved: false
      });
    }
  }
  async deleteCard(file, card, intent) {
    if (this.closed || this.deleting.has(card)) return;
    this.deleting.add(card);
    let committed = false;
    try {
      await this.plugin.store.deleteSelection(file, intent);
      committed = true;
      await this.plugin.refreshAnnotations(file);
    } catch (error) {
      this.cardCache = null;
      console.error("yh-inklight: card deletion or refresh failed", error);
      if (committed) new import_obsidian14.Notice("\u5220\u9664\u5DF2\u4FDD\u5B58\uFF0C\u4F46\u754C\u9762\u5237\u65B0\u5931\u8D25\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u6279\u6CE8\u4FA7\u680F\u3002");
      else if (this.fileForCard(card) !== file || file.path !== intent.path) new import_obsidian14.Notice("\u6765\u6E90\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u6838\u5BF9\u3002");
    } finally {
      this.deleting.delete(card);
    }
  }
  fileForCard(card) {
    const file = this.app.vault.getAbstractFileByPath(card.sourcePath);
    return file instanceof import_obsidian14.TFile ? file : null;
  }
  filterCards(cards) {
    return cards.filter((card) => !this.chapter || card.mode === "epub" && this.chapter === "chapter:" + this.chapterKeys.get(card.id)).filter((card) => this.color === "all" || card.color === this.color).filter((card) => {
      if (this.type === "orphaned") return !!card.orphaned;
      if (this.type === "all") {
        return true;
      }
      if (this.type === "highlight") {
        return card.kind === "highlight";
      }
      return Boolean(card.note);
    }).filter((card) => {
      if (this.tag === ALL_TAGS_FILTER) {
        return true;
      }
      const tag = this.cardTag(card);
      if (this.tag === UNTAGGED_FILTER) {
        return tag === null;
      }
      return tag?.id === this.tag;
    }).filter((card) => {
      if (!this.query) return true;
      const haystack = `${card.sourcePath} ${card.text} ${card.content}`.toLowerCase();
      return haystack.includes(this.query.toLowerCase());
    }).sort((a3, b3) => {
      if (this.sort === "newest") {
        return this.cardUpdatedAt(b3).localeCompare(this.cardUpdatedAt(a3));
      }
      if (this.sort === "oldest") {
        return this.cardUpdatedAt(a3).localeCompare(this.cardUpdatedAt(b3));
      }
      return a3.sourcePath.localeCompare(b3.sourcePath) || (a3.pageNumber ?? 0) - (b3.pageNumber ?? 0) || a3.startOffset - b3.startOffset;
    });
  }
  cardUpdatedAt(card) {
    return card.note?.updatedAt ?? card.createdAt;
  }
  cardTag(card) {
    const note = card.note;
    if (!note) {
      return null;
    }
    return resolveAnnotationTag(this.plugin.settings.annotationTags, {
      tagId: note.tagId,
      tagLabelSnapshot: note.tagLabelSnapshot,
      title: "title" in note ? note.title : void 0,
      noteType: "noteType" in note ? note.noteType : void 0
    });
  }
  renderExportFooter(container, file) {
    const footer = container.createDiv({ cls: "yh-ov-foot" });
    const exportButton = footer.createEl("button", { cls: "yh-export-btn", text: "\u2191 \u5BFC\u51FA\u6279\u6CE8", attr: { type: "button" } });
    exportButton.disabled = this.annotationScope === "current" && !file;
    exportButton.addEventListener("click", async (event) => {
      const state = () => JSON.stringify([
        this.annotationScope,
        this.annotationScope === "current" ? this.sourceFile()?.path : "",
        this.query,
        this.chapter,
        this.color,
        this.type,
        this.tag,
        this.exportFormat,
        this.plugin.settings.exportFolder,
        this.plugin.store.version
      ]);
      const snapshot = state();
      const valid = () => !this.closed && snapshot === state() && (this.annotationScope === "all" || !!file && this.sourceFile()?.path === file.path);
      const folder = this.plugin.settings.exportFolder;
      const full = () => this.annotationScope === "all" ? this.plugin.store.exportAllNotes(this.exportFormat, folder) : this.plugin.store.exportNotes(file, this.exportFormat, folder);
      const fail = (error) => new import_obsidian14.Notice("\u6279\u6CE8\u5BFC\u51FA\u5931\u8D25\uFF1A" + (error instanceof Error ? error.message : String(error)));
      const run = async (write) => {
        exportButton.disabled = true;
        try {
          if (!valid()) throw new Error("\u6279\u6CE8\u6216\u7B5B\u9009\u6761\u4EF6\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4");
          const exported = await write();
          new import_obsidian14.Notice("\u5DF2\u5BFC\u51FA\u7B14\u8BB0\u81F3 " + exported.path);
        } catch (error) {
          fail(error);
        } finally {
          exportButton.disabled = false;
        }
      };
      if (!this.query && !this.chapter && this.color === "all" && this.type === "all" && this.tag === ALL_TAGS_FILTER) {
        await run(full);
        return;
      }
      try {
        const { documents, cards } = await this.loadCards(this.sourceFile());
        if (!valid()) throw new Error("\u8BF7\u91CD\u65B0\u786E\u8BA4\u7B5B\u9009\u8303\u56F4");
        const selection = this.plugin.store.prepareFilteredExport(documents, this.filterCards(cards), this.exportFormat);
        const menu = new import_obsidian14.Menu();
        menu.addItem((item) => item.setTitle(`\u5F53\u524D\u7B5B\u9009\u7ED3\u679C\uFF08${selection.cardCount} \u5F20\u5361\u7247 \xB7 ${selection.count} \u6761\uFF09`).setDisabled(!selection.count).onClick(() => run(() => selection.write(file, folder, valid))));
        menu.addItem((item) => item.setTitle("\u539F\u8303\u56F4\u5168\u90E8").onClick(() => run(full)));
        menu.showAtMouseEvent(event);
      } catch (error) {
        fail(error);
      }
    });
    footer.createDiv({ cls: "yh-ov-export-note", text: this.exportFormatLabel() });
  }
  exportFormatLabel() {
    const labels = {
      summary: "\u5BFC\u51FA\u4E3A Markdown \u6458\u8981",
      "by-color": "\u6309\u989C\u8272\u5206\u7EC4\u5BFC\u51FA",
      "notes-only": "\u53EA\u5BFC\u51FA\u5E26\u7B14\u8BB0\u7684\u6279\u6CE8"
    };
    return labels[this.exportFormat];
  }
  async jumpTo(file, offset2, pageNumber, mode = "md", cfiRange) {
    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file);
    if (import_obsidian14.Platform.isMobile) this.app.workspace.rightSplit.collapse();
    if (mode === "epub" && cfiRange) {
      this.plugin.navigateEpubToCfi(file, cfiRange);
      return;
    }
    if (file.extension.toLowerCase() === "pdf") {
      window.setTimeout(() => {
        document.dispatchEvent(new CustomEvent("yh-pdf-goto-page", { detail: { page: pageNumber } }));
      }, 120);
      return;
    }
    const view = leaf.view instanceof import_obsidian14.MarkdownView ? leaf.view : this.app.workspace.getActiveViewOfType(import_obsidian14.MarkdownView);
    if (!view) {
      return;
    }
    const pos = view.editor.offsetToPos(offset2);
    view.editor.setCursor(pos);
    view.editor.scrollIntoView({ from: pos, to: pos }, true);
    view.containerEl.addClass("yh-flash-target");
    window.setTimeout(() => view.containerEl.removeClass("yh-flash-target"), 850);
  }
};
function isCodeAnchor(anchor) {
  return "isCode" in anchor && Boolean(anchor.isCode);
}
function isCodeLikeText(text2) {
  return /^[ \t]{2,}/m.test(text2) || /\n[ \t]{2,}\S/.test(text2);
}

// src/epub/ReaderTools.ts
function chapters(nodes, sections) {
  const ids = new Map(sections.map((s3, i3) => [String(s3.id), i3]));
  const rows = [];
  function walk(items, parent = -1, depth = 0) {
    for (const raw of items) {
      if (!raw || typeof raw !== "object") continue;
      const node = raw;
      const href = typeof node.href === "string" && !/^(?:[a-z][\w+.-]*:|\/\/)/i.test(node.href.trim()) ? node.href : "";
      const index = rows.length;
      const spineIndex = ids.get(href.split("#")[0]) ?? -1;
      rows.push({ label: node.label?.trim() || "\u7AE0\u8282 " + (index + 1), href, spineIndex, parent, depth });
      if (Array.isArray(node.subitems)) walk(node.subitems, index, depth + 1);
    }
  }
  walk(nodes);
  return rows;
}
function matchingChapters(rows, input) {
  const query = input.trim().toLowerCase();
  const visible = /* @__PURE__ */ new Set();
  rows.forEach(({ label }, index) => {
    if (!label.toLowerCase().includes(query)) return;
    for (let i3 = index; i3 >= 0 && !visible.has(i3); i3 = rows[i3].parent) visible.add(i3);
  });
  return visible;
}
function currentChapterIndex(rows, href, section) {
  if (href) return rows.findIndex((r3) => r3.href === href);
  const index = rows.findIndex((r3) => r3.spineIndex === section);
  return index >= 0 && !rows.some((r3, i3) => i3 !== index && r3.spineIndex === section) ? index : -1;
}
function rememberJump(stack, cfi) {
  if (!cfi) return;
  const previous = stack.indexOf(cfi);
  if (previous >= 0) stack.splice(previous, 1);
  stack.push(cfi);
  if (stack.length > 20) stack.shift();
}
function reviewSection(rows, target, doc, hrefAt) {
  if (!Number.isInteger(target.index) || target.index < 0) return null;
  const candidates = rows.filter((row2) => row2.spineIndex === target.index && row2.href);
  if (!candidates.length) return null;
  let row = candidates[0];
  if (candidates.length > 1 || row.href.includes("#")) {
    if (!doc || !target.anchor) return null;
    const range = target.anchor(doc);
    const start = range.cloneRange(), end = range.cloneRange();
    start.collapse(true);
    end.collapse(false);
    const href = hrefAt(start);
    if (!href || href !== hrefAt(end)) return null;
    const matches = candidates.filter((r3) => r3.href === href);
    if (matches.length !== 1) return null;
    row = matches[0];
  }
  const index = rows.indexOf(row);
  return { key: row.href, label: index + 1 + ". " + row.label };
}

// src/epub/EpubPreviews.ts
var import_obsidian15 = require("obsidian");
function semantic(el, name) {
  const type = el.getAttributeNS("http://www.idpf.org/2007/ops", "type") ?? el.getAttribute("epub:type");
  return type?.split(/\s+/).includes(name) || el.getAttribute("role") === "doc-" + name;
}
function footnote(link) {
  const href = link.getAttribute("href");
  if (!href?.startsWith("#")) return "";
  let id;
  try {
    id = decodeURIComponent(href.slice(1));
  } catch {
    return "";
  }
  const target = link.ownerDocument.getElementById(id);
  if (!target || target.matches("script,style,template,[hidden],[aria-hidden=true]") || !semantic(link, "noteref") && !semantic(target, "footnote")) return "";
  const copy = target.cloneNode(true);
  copy.querySelectorAll("script,style,noscript,template,[hidden],[aria-hidden=true],a").forEach((el) => {
    if (el.matches("[hidden],[aria-hidden=true]") || el.localName !== "a" || semantic(el, "backlink") || link.id && el.getAttribute("href") === "#" + link.id) el.remove();
  });
  return copy.textContent?.trim() ?? "";
}
var Preview = class extends import_obsidian15.Modal {
  constructor(app, source, done) {
    super(app);
    this.source = source;
    this.done = done;
  }
  onClose() {
    this.contentEl.empty();
    this.done();
    if (this.source.isConnected) {
      const temporary = this.source.tabIndex < 0 && !this.source.hasAttribute("tabindex");
      if (temporary) this.source.tabIndex = -1;
      this.source.focus({ preventScroll: true });
      if (temporary) this.source.removeAttribute("tabindex");
    }
  }
  showImage(image) {
    this.setTitle(image.alt || "\u63D2\u56FE");
    this.modalEl.addClass("yh-image-preview");
    const tools = this.contentEl.createDiv({ cls: "yh-preview-tools" });
    const frame = this.contentEl.createDiv({ cls: "yh-preview-frame" });
    const img = frame.createEl("img", { attr: { alt: image.alt, draggable: "false" } });
    img.onerror = () => {
      this.close();
      new import_obsidian15.Notice("\u65E0\u6CD5\u663E\u793A\u63D2\u56FE");
    };
    img.src = image.currentSrc || image.src;
    let zoom = 0;
    const resize = (scale) => {
      zoom = scale;
      img.style.width = scale ? image.naturalWidth * scale + "px" : "100%";
      img.style.height = scale ? "auto" : "100%";
      frame.scrollTo(0, 0);
    };
    for (const [label, icon, scale] of [["\u9002\u5E94\u7A97\u53E3", "maximize", 0], ["100%", "", 1], ["200%", "", 2]]) {
      const button = tools.createEl("button", { attr: { title: label, "aria-label": label } });
      if (icon) (0, import_obsidian15.setIcon)(button, icon);
      else button.setText(label);
      button.onclick = () => resize(scale);
    }
    resize(0);
    img.ondblclick = () => resize(zoom === 2 ? 0 : 2);
    frame.onclick = (e3) => {
      if (e3.target === frame) this.close();
    };
    img.onpointerdown = (e3) => {
      if (!zoom || e3.pointerType !== "mouse") return;
      img.setPointerCapture(e3.pointerId);
      const x3 = e3.clientX + frame.scrollLeft, y3 = e3.clientY + frame.scrollTop;
      img.onpointermove = (move) => frame.scrollTo(x3 - move.clientX, y3 - move.clientY);
      img.onlostpointercapture = () => img.onpointermove = null;
    };
  }
};
var EpubPreviews = class {
  constructor() {
    this.bindings = /* @__PURE__ */ new Map();
  }
  attach(app, doc, eink) {
    if (this.bindings.has(doc)) return;
    let bypass = false;
    let start;
    const down = (e3) => {
      start = [e3.clientX, e3.clientY];
    };
    const click = (e3) => {
      if (bypass || e3.defaultPrevented || e3.button || e3.ctrlKey || e3.metaKey || e3.altKey || e3.shiftKey || doc.getSelection()?.isCollapsed === false || e3.detail && start && Math.hypot(e3.clientX - start[0], e3.clientY - start[1]) > 6) return;
      const target = e3.target;
      if (!target?.closest || target.closest("button,input,textarea,select,[contenteditable=true]")) return;
      const link = target.closest("a");
      const note = link ? footnote(link) : "";
      const image = !link && target.localName === "img" ? target : null;
      if (!note && !(image?.complete && image.naturalWidth && /^(blob:|data:image\/(png|jpeg|gif|webp|avif);)/i.test(image.currentSrc || image.src))) return;
      const modal = new Preview(app, link ?? target, () => {
        this.modal = void 0;
      });
      try {
        this.modal?.close();
        this.modal = modal;
        modal.modalEl.addClass("yh-book-preview");
        modal.modalEl.toggleClass("yh-epub-eink", eink);
        if (link) {
          modal.setTitle("\u811A\u6CE8");
          modal.contentEl.createEl("p", { text: note });
          modal.contentEl.createEl("button", { text: "\u524D\u5F80\u539F\u6587" }).onclick = () => {
            modal.close();
            bypass = true;
            try {
              link.click();
            } finally {
              bypass = false;
            }
          };
        } else if (image) modal.showImage(image);
        modal.open();
        if (link && doc.defaultView && modal.modalEl.ownerDocument.body.clientWidth > 720) {
          const frame = doc.defaultView.frameElement?.getBoundingClientRect();
          const box = modal.modalEl;
          if (frame) {
            box.addClass("yh-footnote-positioned");
            box.style.left = Math.max(8, Math.min(frame.left + e3.clientX, box.ownerDocument.body.clientWidth - box.offsetWidth - 8)) + "px";
            box.style.top = Math.max(8, Math.min(frame.top + e3.clientY + 12, box.ownerDocument.documentElement.clientHeight - box.offsetHeight - 8)) + "px";
          }
        }
        e3.preventDefault();
        e3.stopPropagation();
      } catch {
        modal.close();
      }
    };
    const detach = () => {
      doc.removeEventListener("pointerdown", down, true);
      doc.removeEventListener("click", click, true);
      doc.defaultView?.removeEventListener("pagehide", detach);
      this.bindings.delete(doc);
    };
    doc.addEventListener("pointerdown", down, true);
    doc.addEventListener("click", click, true);
    doc.defaultView?.addEventListener("pagehide", detach);
    this.bindings.set(doc, detach);
  }
  dispose() {
    this.modal?.close();
    for (const detach of this.bindings.values()) detach();
  }
};

// src/epub/EpubReaderView.ts
var import_obsidian20 = require("obsidian");

// src/epub/EpubProgressManager.ts
var EpubProgressManager = class {
  constructor(now = () => performance.now()) {
    this.now = now;
    this.accumulated = 0;
    this.since = null;
  }
  reset(seconds = 0) {
    this.accumulated = seconds * 1e3;
    this.since = null;
  }
  setActive(active) {
    const wasActive = this.since !== null;
    if (active === wasActive) return false;
    const time = this.now();
    if (this.since !== null) this.accumulated += Math.max(0, time - this.since);
    this.since = active ? time : null;
    return wasActive;
  }
  get active() {
    return this.since !== null;
  }
  get seconds() {
    const running = this.since === null ? 0 : Math.max(0, this.now() - this.since);
    return Math.floor((this.accumulated + running) / 1e3);
  }
};

// src/epub/EpubChapterResolver.ts
function resolveChapterLabel(entries, spineIndex) {
  if (!Number.isFinite(spineIndex) || entries.length === 0) {
    return "";
  }
  let best = "";
  for (const entry of entries) {
    if (entry.spineIndex <= spineIndex) {
      best = entry.label;
    } else {
      break;
    }
  }
  return best;
}
function normalizeCfi(cfi) {
  if (!cfi) {
    return "";
  }
  if (typeof cfi === "string") {
    return cfi;
  }
  if (typeof cfi === "object" && cfi !== null) {
    const obj = cfi;
    if (typeof obj.str === "string" && obj.str.startsWith("epubcfi(")) {
      return obj.str;
    }
    if (typeof obj.toString === "function") {
      const s3 = obj.toString();
      if (s3.startsWith("epubcfi(")) {
        return s3;
      }
    }
  }
  return "";
}
function normalizePercent(percent) {
  if (!Number.isFinite(percent) || percent < 0) {
    return 0;
  }
  if (percent > 1) {
    return Math.min(percent / 100, 1);
  }
  return percent;
}

// src/epub/EpubStylesheetInliner.ts
var UNSAFE_TAGS = /* @__PURE__ */ new Set(["script", "iframe", "object", "embed"]);
var URL_ATTRS = /* @__PURE__ */ new Set(["src", "href", "xlink:href", "formaction", "action"]);
function isBlockedStylesheetHref(href) {
  return href.startsWith("blob:") || href.startsWith("data:");
}
function isUnsafeUrl(value) {
  const normalized = value.trim().replace(/[ -\s]+/g, "").toLowerCase();
  return normalized.startsWith("javascript:") || normalized.startsWith("vbscript:") || normalized.startsWith("data:text/html") || normalized.startsWith("data:application/xhtml+xml") || normalized.startsWith("data:image/svg+xml");
}
function elementLocalName(el) {
  return (el.localName || el.tagName.split(":").pop() || "").toLowerCase();
}
function attrLocalName(attrName) {
  return attrName.toLowerCase();
}
function stripUnsafeAttributes(el) {
  const attributes = Array.from(el.attributes);
  for (const attr of attributes) {
    const name = attrLocalName(attr.name);
    const localName = name.includes(":") ? name.split(":").pop() ?? name : name;
    if (localName.startsWith("on") || localName === "srcdoc") {
      el.removeAttribute(attr.name);
      continue;
    }
    if ((URL_ATTRS.has(name) || URL_ATTRS.has(localName)) && isUnsafeUrl(attr.value)) {
      el.removeAttribute(attr.name);
      continue;
    }
    if (localName === "style" && /(javascript:|vbscript:|expression\s*\()/i.test(attr.value)) {
      el.removeAttribute(attr.name);
    }
  }
}
function stripScriptsFromDocument(doc) {
  const allElements = Array.from(doc.getElementsByTagName("*"));
  for (let index = allElements.length - 1; index >= 0; index -= 1) {
    const el = allElements[index];
    if (UNSAFE_TAGS.has(elementLocalName(el))) {
      el.parentNode?.removeChild(el);
      continue;
    }
    stripUnsafeAttributes(el);
  }
}
async function inlineBlockedStylesheets(contents) {
  if (!contents?.document) {
    return;
  }
  const doc = contents.document;
  stripScriptsFromDocument(doc);
  const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"]'));
  for (const node of links) {
    const link = node;
    const href = link.getAttribute("href");
    if (!href || !isBlockedStylesheetHref(href)) {
      continue;
    }
    try {
      const css = await readStylesheetHref(href);
      if (!css) {
        link.remove();
        continue;
      }
      const style2 = doc.createElement("style");
      style2.setAttribute("data-yh-inlined", "1");
      style2.textContent = css;
      link.parentNode?.insertBefore(style2, link);
      link.remove();
    } catch (error) {
      console.warn("yh-inklight: stylesheet inline failed in content hook", href, error);
      link.remove();
    }
  }
}
function readStylesheetHref(href) {
  if (href.startsWith("data:")) {
    const commaIndex = href.indexOf(",");
    if (commaIndex < 0) {
      return Promise.resolve("");
    }
    const meta = href.slice(0, commaIndex);
    const payload = href.slice(commaIndex + 1);
    const css = meta.includes("base64") ? atob(payload) : decodeURIComponent(payload);
    return Promise.resolve(css);
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", href);
    xhr.responseType = "text";
    xhr.onload = () => resolve(xhr.responseText ?? "");
    xhr.onerror = () => reject(new Error(`Stylesheet read failed: ${href}`));
    xhr.send();
  });
}

// src/epub/EpubThemeManager.ts
var OBSIDIAN_CSS_VARS = {
  background: "--background-primary",
  text: "--text-normal",
  link: "--link-color",
  selection: "--text-selection",
  accent: "--interactive-accent"
};
var STATIC_THEME_COLORS = {
  white: {
    background: "#FFFFFF",
    textColor: "#333333",
    linkColor: "#7B2D8E",
    selectionBg: "rgba(0, 100, 200, 0.25)",
    accent: "#7B2D8E"
  },
  warm: {
    background: "#FAF9DE",
    textColor: "#333333",
    linkColor: "#8B6914",
    selectionBg: "rgba(139, 105, 20, 0.2)",
    accent: "#B8860B"
  },
  green: {
    background: "#E3EDCD",
    textColor: "#333333",
    linkColor: "#2E7D32",
    selectionBg: "rgba(46, 125, 50, 0.2)",
    accent: "#388E3C"
  },
  sepia: {
    background: "#F4ECD8",
    textColor: "#5C4B37",
    linkColor: "#8B4513",
    selectionBg: "rgba(139, 69, 19, 0.2)",
    accent: "#A0522D"
  },
  dark: {
    background: "#1C1C1E",
    textColor: "#A8A8A8",
    linkColor: "#9CA3AF",
    selectionBg: "rgba(100, 100, 120, 0.35)",
    accent: "#6B7280"
  }
};
function getCssVariable(name) {
  return getComputedStyle(document.body).getPropertyValue(name).trim();
}
function toCssValue(raw) {
  if (!raw) {
    return "";
  }
  return raw;
}
var EpubThemeManager = class {
  constructor(fontFamily) {
    this.fontFamily = fontFamily ?? "";
  }
  // ------ 公共 API ------
  /**
   * 将所有 6 种主题注册到 epub.js rendition 的主题系统。
   * 必须在 rendition 初始化后、首次 applyTheme 之前调用一次。
   */
  registerThemes(rendition) {
    for (const themeDef of EPUB_READING_THEMES) {
      const colors = this.resolveThemeColors(themeDef.id);
      const rules = this.buildCssRules(colors);
      rendition.themes.register(themeDef.id, rules);
    }
  }
  /**
   * 将指定主题应用到 rendition，同时更新 iframe 外层容器的背景色。
   */
  applyTheme(rendition, themeId) {
    const colors = this.resolveThemeColors(themeId);
    rendition.themes.select(themeId);
    const container = this.findRenditionContainer(rendition);
    if (container) {
      container.style.backgroundColor = colors.background;
    }
    if (themeId === "obsidian") {
      this.watchObsidianThemeChanges(rendition, container);
    }
  }
  /**
   * 解析指定主题的完整颜色集。
   * obsidian 主题从 CSS 变量实时读取；其余主题返回静态预设值。
   */
  resolveThemeColors(themeId) {
    if (themeId === "obsidian") {
      return this.resolveObsidianColors();
    }
    return STATIC_THEME_COLORS[themeId];
  }
  // ------ 私有方法 ------
  resolveObsidianColors() {
    const background = toCssValue(getCssVariable(OBSIDIAN_CSS_VARS.background)) || "#ffffff";
    const textColor = toCssValue(getCssVariable(OBSIDIAN_CSS_VARS.text)) || "#333333";
    const linkColor = toCssValue(getCssVariable(OBSIDIAN_CSS_VARS.link)) || "#7B2D8E";
    const selectionRaw = toCssValue(getCssVariable(OBSIDIAN_CSS_VARS.selection)) || "rgba(0, 100, 200, 0.25)";
    const accent = toCssValue(getCssVariable(OBSIDIAN_CSS_VARS.accent)) || "#7B2D8E";
    return {
      background,
      textColor,
      linkColor,
      selectionBg: selectionRaw,
      accent
    };
  }
  buildCssRules(colors) {
    const rules = {
      "body": [
        `background-color: ${colors.background} !important`,
        `color: ${colors.textColor} !important`,
        this.fontFamily ? `font-family: "${this.fontFamily}", serif !important` : ""
      ].filter(Boolean).join("; "),
      "p, div, span, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, dt, dd": [
        `color: ${colors.textColor} !important`
      ].join("; "),
      "a, a:link, a:visited": [
        `color: ${colors.linkColor} !important`
      ].join("; "),
      "::selection": [
        `background: ${colors.selectionBg} !important`
      ].join("; "),
      "img": [
        "max-width: 100% !important",
        "height: auto !important"
      ].join("; ")
    };
    return rules;
  }
  /**
   * 尝试从 rendition 内部找到外层 iframe 容器元素。
   * epub.js v0.3 的 rendition 对象结构: rendition.manager?.view?.element 或
   * 直接从 rendition 的 DOM 容器取 iframe 父级。
   */
  findRenditionContainer(rendition) {
    if (typeof rendition?.manager?.view?.container === "object") {
      const el = rendition.manager.view.container;
      return el.parentElement ?? el;
    }
    if (rendition?.manager?.views) {
      const firstView = rendition.manager.views()[0];
      if (firstView?.iframe?.parentElement) {
        return firstView.iframe.parentElement;
      }
    }
    return null;
  }
  /**
   * 监听 Obsidian 原生主题变化（亮/暗切换或 CSS snippet 变更），
   * 自动刷新 epub rendition 的颜色。
   */
  watchObsidianThemeChanges(rendition, container) {
    const observer = new MutationObserver(() => {
      const colors = this.resolveObsidianColors();
      const rules = this.buildCssRules(colors);
      rendition.themes.register("obsidian", rules);
      rendition.themes.select("obsidian");
      if (container) {
        container.style.backgroundColor = colors.background;
      }
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"]
    });
    if (typeof rendition.on === "function") {
      rendition.on("destroyed", () => {
        observer.disconnect();
      });
    }
  }
};

// src/epub/EpubFoliateGuard.ts
var FOLIATE_CUSTOM_ELEMENT_NAMES = /* @__PURE__ */ new Set([
  "foliate-view",
  "foliate-fxl",
  "foliate-paginator"
]);
var GUARD_FLAG = "__yhFoliateCustomElementGuardInstalled__";
var ORIGINAL_DEFINE_KEY = "__yhFoliateOriginalCustomElementDefine__";
function installFoliateCustomElementGuard(registry = customElements) {
  const globalScope = window;
  if (globalScope[GUARD_FLAG]) {
    return;
  }
  const originalDefine = globalScope[ORIGINAL_DEFINE_KEY] || registry.define.bind(registry);
  globalScope[ORIGINAL_DEFINE_KEY] = originalDefine;
  registry.define = function defineWithFoliateGuard(name, constructor, options) {
    if (FOLIATE_CUSTOM_ELEMENT_NAMES.has(name) && this.get(name)) {
      return;
    }
    return originalDefine.call(this, name, constructor, options);
  };
  globalScope[GUARD_FLAG] = true;
}

// src/epub/EpubFoliatePatches.ts
var import_obsidian16 = require("obsidian");
var foliateBlobIframePatchInstalled = false;
var foliateBlobIframeLoadTokens = /* @__PURE__ */ new WeakMap();
async function readBlobUrlAsText(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }
  return response.text();
}
async function inlineBlobStylesheetsInHtml(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"]'));
  await Promise.all(
    links.map(async (link) => {
      const href = link.getAttribute("href") || "";
      if (!href.startsWith("blob:")) {
        return;
      }
      try {
        const response = await fetch(href);
        const css = await response.text();
        const style2 = doc.createElement("style");
        style2.textContent = css;
        link.replaceWith(style2);
      } catch (error) {
        console.warn("yh-inklight: inline blob css failed", href, error);
      }
    })
  );
  return doc.documentElement.outerHTML;
}
function installFoliateBlobIframePatch(onLoadError) {
  if (foliateBlobIframePatchInstalled || typeof HTMLIFrameElement === "undefined") {
    return;
  }
  const srcDescriptor = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "src");
  if (!srcDescriptor?.set) {
    foliateBlobIframePatchInstalled = true;
    return;
  }
  const getIframeSrc = (iframe) => {
    if (!srcDescriptor.get) {
      return iframe.getAttribute("src") || "";
    }
    return srcDescriptor.get.call(iframe);
  };
  const setIframeSrc = (iframe, value) => {
    if (!srcDescriptor.set) {
      return;
    }
    srcDescriptor.set.call(iframe, value);
  };
  Object.defineProperty(HTMLIFrameElement.prototype, "src", {
    configurable: true,
    enumerable: srcDescriptor.enumerable ?? true,
    get() {
      return getIframeSrc(this);
    },
    set(value) {
      const normalizedValue = String(value || "");
      if (!normalizedValue.startsWith("blob:")) {
        setIframeSrc(this, normalizedValue);
        return;
      }
      const loadToken = (foliateBlobIframeLoadTokens.get(this) || 0) + 1;
      foliateBlobIframeLoadTokens.set(this, loadToken);
      void readBlobUrlAsText(normalizedValue).then((html) => inlineBlobStylesheetsInHtml(html)).then((inlined) => {
        if (foliateBlobIframeLoadTokens.get(this) !== loadToken) {
          return;
        }
        this.srcdoc = inlined;
      }).catch((error) => {
        try {
          setIframeSrc(this, normalizedValue);
        } catch {
        }
        onLoadError(error);
      });
    }
  });
  foliateBlobIframePatchInstalled = true;
}

// src/epub/EpubFoliateLoader.ts
var viewModulePromise = null;
async function ensureViewModule() {
  if (!viewModulePromise) {
    viewModulePromise = Promise.resolve().then(() => (init_view(), view_exports));
  }
  return viewModulePromise;
}
async function ensureFoliateViewRegistered() {
  installFoliateCustomElementGuard();
  installFoliateBlobIframePatch((error) => {
    console.warn("yh-inklight: foliate blob iframe \u52A0\u8F7D\u5931\u8D25", error);
  });
  if (customElements.get("foliate-view")) {
    return;
  }
  const mod = await ensureViewModule();
  const ViewConstructor = mod.View ?? mod.default;
  if (ViewConstructor && !customElements.get("foliate-view")) {
    customElements.define("foliate-view", ViewConstructor);
  }
}
function guardPaginatorResize(view) {
  const renderer = view.renderer;
  if (!(renderer instanceof HTMLElement) || renderer.localName !== "foliate-paginator" || !renderer.render || !renderer.getContents) return;
  const render = renderer.render.bind(renderer);
  renderer.render = () => {
    const doc = renderer.getContents?.()[0]?.doc;
    if (doc?.documentElement && doc.body && doc.defaultView) render();
  };
}
async function createFoliateView(container) {
  await ensureFoliateViewRegistered();
  const element = activeDocument.createElement("foliate-view");
  container.appendChild(element);
  return element;
}
function readBlobUrlAsText2(url) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url);
    xhr.responseType = "text";
    xhr.onload = () => {
      if (xhr.status === 0 || xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.responseText || "");
        return;
      }
      reject(new Error(`Failed to read blob URL (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Failed to read blob URL"));
    xhr.send();
  });
}
function readBlobUrlAsDataUrl(url) {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url);
    xhr.responseType = "blob";
    xhr.onload = () => {
      if (!(xhr.status === 0 || xhr.status >= 200 && xhr.status < 300) || !(xhr.response instanceof Blob)) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(xhr.response);
    };
    xhr.onerror = () => resolve(null);
    xhr.send();
  });
}
async function inlineBlobCssImports(cssText, visited = /* @__PURE__ */ new Set()) {
  const importPattern = /@import\s+(?:url\()?['"]?([^'")]+)['"]?\)?\s*;/gi;
  let output = cssText;
  for (const match of Array.from(cssText.matchAll(importPattern))) {
    const href = (match[1] || "").trim();
    if (!href.startsWith("blob:") || visited.has(href)) {
      continue;
    }
    visited.add(href);
    try {
      const imported = await readBlobUrlAsText2(href);
      output = output.replace(match[0], await inlineBlobCssImports(imported, visited));
    } catch {
      output = output.replace(match[0], "");
    }
  }
  return output;
}
async function inlineBlobCssUrls(cssText, visited = /* @__PURE__ */ new Set()) {
  const urlPattern = /url\(\s*(['"]?)(blob:[^'")]+)\1\s*\)/gi;
  let output = cssText;
  for (const match of Array.from(cssText.matchAll(urlPattern))) {
    const href = (match[2] || "").trim();
    if (!href.startsWith("blob:") || visited.has(href)) {
      continue;
    }
    visited.add(href);
    const dataUrl = await readBlobUrlAsDataUrl(href);
    output = output.replace(match[0], dataUrl ? `url("${dataUrl}")` : "");
  }
  return output;
}
async function normalizeFoliateCss(cssText) {
  return inlineBlobCssUrls(await inlineBlobCssImports(cssText));
}
async function transformFoliateMarkup(markup, mediaType) {
  const parserType = mediaType.includes("html") ? "text/html" : "application/xhtml+xml";
  let doc;
  try {
    doc = new DOMParser().parseFromString(markup, parserType);
  } catch {
    return markup;
  }
  for (const element of Array.from(doc.querySelectorAll("script, iframe, object, embed"))) {
    element.remove();
  }
  for (const element of Array.from(doc.querySelectorAll("*"))) {
    for (const attr of Array.from(element.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value || "";
      if (name.startsWith("on") || name === "srcdoc" || /^javascript:/i.test(value.trim())) {
        element.removeAttribute(attr.name);
      }
    }
  }
  for (const style2 of Array.from(doc.querySelectorAll("style"))) {
    if (style2.textContent) {
      style2.textContent = await normalizeFoliateCss(style2.textContent);
    }
  }
  for (const link of Array.from(doc.querySelectorAll('link[rel~="stylesheet"][href]'))) {
    const href = link.getAttribute("href") || "";
    if (!href.startsWith("blob:")) {
      continue;
    }
    try {
      const css = await normalizeFoliateCss(await readBlobUrlAsText2(href));
      const style2 = doc.createElement("style");
      style2.setAttribute("data-yh-foliate-inlined", "1");
      style2.textContent = css;
      link.replaceWith(style2);
    } catch {
      link.remove();
    }
  }
  for (const element of Array.from(doc.querySelectorAll("[style]"))) {
    const styleValue = element.getAttribute("style") || "";
    if (/blob:/i.test(styleValue)) {
      element.setAttribute("style", await normalizeFoliateCss(styleValue));
    }
  }
  return parserType === "text/html" ? doc.documentElement.outerHTML : new XMLSerializer().serializeToString(doc);
}
function attachFoliateTransformPipeline(book) {
  book.transformTarget?.addEventListener("data", (event) => {
    const detail = event.detail;
    if (!detail?.data) {
      return;
    }
    const mediaType = String(detail.type || "").toLowerCase();
    detail.data = Promise.resolve(detail.data).then(async (payload) => {
      if (typeof payload !== "string") {
        return payload;
      }
      if (mediaType.includes("css")) {
        return normalizeFoliateCss(payload);
      }
      if (mediaType.includes("html") || mediaType.includes("xml") || mediaType.includes("svg")) {
        return transformFoliateMarkup(payload, mediaType);
      }
      return payload;
    });
  });
}
async function openBookFromBuffer(view, buffer, filename) {
  const isTxt = /\.txt$/i.test(filename);
  if (isTxt) {
    const text2 = new TextDecoder().decode(buffer);
    const html = buildTxtHtml(filename, text2);
    const parser2 = new DOMParser();
    const sectionId = "txt-section-1.xhtml";
    const blobUrl = URL.createObjectURL(new Blob([html], { type: "application/xhtml+xml" }));
    const createDoc = () => parser2.parseFromString(html, "application/xhtml+xml");
    const book2 = {
      sections: [{
        id: sectionId,
        cfi: "epubcfi(/6/2)",
        linear: "yes",
        size: text2.length,
        // ⚠️ load() 必须返回 URL（blob/data），foliate 直接 iframe.src = src；返回 HTML 字符串会导致空白
        load: () => blobUrl,
        createDocument: () => createDoc(),
        unload: () => {
          try {
            URL.revokeObjectURL(blobUrl);
          } catch {
          }
        }
      }],
      toc: [{ label: filename.replace(/\.txt$/i, ""), href: sectionId }],
      metadata: { title: filename.replace(/\.txt$/i, ""), author: "", language: "zh-CN" },
      rendition: {},
      splitTOCHref: (href) => [href, null],
      getTOCFragment: (doc) => doc.body,
      isExternal: (href) => /^\w+:/i.test(String(href || "")),
      // Use foliate's standard CFI range resolver, including temporary search markers.
      resolveHref: () => ({ index: 0, anchor: () => 0 }),
      destroy: () => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
        }
      }
    };
    await view.open(book2);
    return;
  }
  const file = new File([buffer], filename, { type: "application/epub+zip" });
  const mod = await ensureViewModule();
  const book = mod.makeBook ? await mod.makeBook(file) : file;
  if (book && typeof book === "object" && "transformTarget" in book) {
    attachFoliateTransformPipeline(book);
  }
  await view.open(book);
}
function buildTxtHtml(filename, text2) {
  const title = filename.replace(/\.txt$/i, "");
  const paragraphs = text2.replace(/\r\n?/g, "\n").split(/\n{2,}/).map((block) => block.replace(/\s+$/g, "").trim()).filter(Boolean);
  const body = paragraphs.map((p3) => `<p>${escapeHtml(p3).replace(/\n/g, "<br />")}</p>`).join("\n");
  return `<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title><style>body{margin:0;padding:1em 1.5em;font-family:inherit;font-size:1em;line-height:1.8;word-break:break-word;overflow-wrap:anywhere;}p{margin:0 0 0.95em;text-indent:2em;white-space:pre-wrap;}</style></head><body>${body}</body></html>`;
}
function escapeHtml(s3) {
  return String(s3).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
async function showFoliateStart(view) {
  if (typeof view.goToTextStart === "function") {
    await view.goToTextStart();
    return;
  }
  if (typeof view.init === "function") {
    await view.init({ showTextStart: true });
    return;
  }
  const renderer = view.renderer;
  if (typeof renderer?.next === "function") {
    await renderer.next();
  }
}

// src/epub/EpubNoteModal.ts
var import_obsidian17 = require("obsidian");
var EpubNoteModal = class extends import_obsidian17.Modal {
  constructor(app, selectedText, tags, initial, onSubmit, titleText = "\u5199\u4E0B\u4F60\u7684\u60F3\u6CD5") {
    super(app);
    this.tags = tags;
    this.selectedText = selectedText;
    this.note = initial.note ?? "";
    this.color = initial.color ?? "yellow";
    this.style = initial.style ?? "fill";
    this.tagId = resolveAnnotationTag(tags, initial)?.id ?? tags.find((tag) => tag.enabled)?.id ?? "";
    this.onSubmit = onSubmit;
    this.titleText = titleText;
  }
  submit(ta) {
    this.note = ta.value.trim();
    this.close();
    this.onSubmit({
      note: this.note,
      color: this.color,
      style: this.style,
      tagId: this.note ? this.tagId : void 0,
      tagLabelSnapshot: this.note ? this.tags.find((tag) => tag.id === this.tagId)?.name : void 0
    });
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("yh-epub-note-modal");
    contentEl.createEl("h3", { text: this.titleText });
    const quote = contentEl.createDiv({ cls: "yh-epub-note-quote" });
    quote.setText(
      this.selectedText.length > 240 ? this.selectedText.slice(0, 240) + "\u2026" : this.selectedText
    );
    const colorRow = contentEl.createDiv({ cls: "yh-epub-note-colors" });
    colorRow.createEl("span", { cls: "yh-epub-note-label", text: "\u753B\u7EBF\u989C\u8272" });
    const dots = colorRow.createDiv({ cls: "yh-epub-color-dots" });
    const dotEls = {};
    for (const c2 of ANNOTATION_COLORS) {
      const dot = dots.createDiv({ cls: "yh-epub-color-dot" });
      dot.setAttribute("data-color", c2);
      dot.style.background = EPUB_COLOR_MAP[c2];
      dot.title = COLOR_LABELS[c2];
      if (c2 === this.color) {
        dot.addClass("is-active");
      }
      dot.addEventListener("click", () => {
        this.color = c2;
        Object.values(dotEls).forEach((d2) => d2.removeClass("is-active"));
        dot.addClass("is-active");
      });
      dotEls[c2] = dot;
    }
    const styleRow = contentEl.createDiv({ cls: "yh-epub-note-styles" });
    styleRow.createEl("span", { cls: "yh-epub-note-label", text: "\u6807\u6CE8\u6837\u5F0F" });
    const styleChips = styleRow.createDiv({ cls: "yh-epub-style-chips" });
    const styleEls = {};
    for (const s3 of EPUB_HIGHLIGHT_STYLES) {
      const chip = styleChips.createDiv({ cls: "yh-epub-style-chip" });
      chip.setText(s3.label);
      chip.title = s3.label;
      chip.setAttribute("data-style", s3.id);
      if (s3.id === this.style) {
        chip.addClass("is-active");
      }
      chip.addEventListener("click", () => {
        this.style = s3.id;
        Object.values(styleEls).forEach((c2) => c2.removeClass("is-active"));
        chip.addClass("is-active");
      });
      styleEls[s3.id] = chip;
    }
    const typeRow = contentEl.createDiv({ cls: "yh-epub-note-type-row" });
    typeRow.createEl("span", { cls: "yh-epub-note-label", text: "\u6807\u7B7E" });
    const chips = typeRow.createDiv({ cls: "yh-epub-note-type-chips" });
    const chipEls = {};
    for (const tag of this.tags.filter((item) => item.enabled || item.id === this.tagId)) {
      const chip = chips.createDiv({ cls: "yh-epub-note-type-chip" });
      chip.title = tag.enabled ? tag.name : `${tag.name}\uFF08\u5DF2\u505C\u7528\uFF09`;
      chip.setAttribute("data-tag-id", tag.id);
      const icon = chip.createSpan({ cls: "yh-epub-note-type-icon" });
      (0, import_obsidian17.setIcon)(icon, tag.icon);
      chip.createSpan({ text: tag.name });
      if (tag.id === this.tagId) {
        chip.addClass("is-active");
      }
      chip.addEventListener("click", () => {
        this.tagId = tag.id;
        Object.values(chipEls).forEach((c2) => c2.removeClass("is-active"));
        chip.addClass("is-active");
      });
      chipEls[tag.id] = chip;
    }
    const ta = contentEl.createEl("textarea", { cls: "yh-epub-note-textarea" });
    ta.placeholder = "\u5728\u8FD9\u91CC\u5199\u4E0B\u4F60\u7684\u60F3\u6CD5\u6216\u8054\u60F3\u2026";
    ta.value = this.note;
    ta.rows = 6;
    window.setTimeout(() => ta.focus(), 30);
    const actions = contentEl.createDiv({ cls: "yh-epub-note-actions" });
    const cancelBtn = actions.createEl("button", {
      text: "\u53D6\u6D88",
      cls: "yh-epub-note-cancel"
    });
    const saveBtn = actions.createEl("button", {
      text: "\u4FDD\u5B58",
      cls: "yh-epub-note-save"
    });
    saveBtn.addClass("mod-cta");
    cancelBtn.addEventListener("click", () => this.close());
    saveBtn.addEventListener("click", () => this.submit(ta));
    ta.addEventListener("keydown", (e3) => {
      if ((e3.ctrlKey || e3.metaKey) && e3.key === "Enter") {
        e3.preventDefault();
        this.submit(ta);
      }
      if (e3.key === "Escape") {
        e3.preventDefault();
        this.close();
      }
    });
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/epub/EpubLayoutController.ts
function getEpubLayoutAttributes(flow, contentWidth = 760) {
  return {
    flow,
    margin: flow === "paginated" ? "28px" : "0px",
    gap: "8%",
    "max-inline-size": `${contentWidth}px`
  };
}
function escapeEpubFontFamilyCss(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "\\A ").replace(/\n/g, "\\A ");
}
function getEpubFontFamilyCss(fontFamily, customFontEnabled = false, customFontFamily = "") {
  let preset = "";
  switch (fontFamily) {
    case "serif":
      preset = "Georgia, 'Noto Serif SC', 'Source Han Serif SC', serif";
      break;
    case "sans":
      preset = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans SC', sans-serif";
      break;
    case "kaiti":
      preset = "'KaiTi', 'STKaiti', 'Noto Serif CJK SC', serif";
      break;
    default:
      break;
  }
  if (!customFontEnabled || !customFontFamily) {
    return preset;
  }
  const custom = `"${escapeEpubFontFamilyCss(customFontFamily)}"`;
  return `${custom}, ${preset || "serif"}`;
}
function getEpubAppearanceColors(colors, einkMode) {
  if (!einkMode) {
    return colors;
  }
  return {
    background: "#ffffff",
    textColor: "#000000",
    linkColor: "#000000",
    selectionBg: "#000000",
    accent: "#000000"
  };
}
var EpubLayoutController = class {
  constructor(view, flow, contentWidth = 760) {
    this.view = view;
    this.flow = flow;
    this.contentWidth = contentWidth;
  }
  initialize() {
    this.view.classList.add("yh-epub-foliate-view");
    this.apply();
  }
  setFlow(flow) {
    this.setLayout(flow, this.contentWidth);
  }
  setContentWidth(contentWidth) {
    this.setLayout(this.flow, contentWidth);
  }
  setLayout(flow, contentWidth) {
    this.flow = flow;
    this.contentWidth = contentWidth;
    this.apply();
  }
  apply() {
    const attrs = getEpubLayoutAttributes(this.flow, this.contentWidth);
    const host = this.view;
    const renderer = this.view.renderer;
    for (const [name, value] of Object.entries(attrs)) {
      host.setAttribute(name, value);
      renderer?.setAttribute?.(name, value);
    }
    this.view.renderer?.render?.();
  }
  applyAppearance(colors, size, lineHeight, fontFamily, customFontEnabled, customFontFamily, textAlign, einkMode, readerContainer) {
    const fontFamilyCss = getEpubFontFamilyCss(fontFamily, customFontEnabled, customFontFamily);
    const appearanceColors = getEpubAppearanceColors(colors, einkMode);
    const customFontSelectors = "body, body p, body div, body span, body li, body h1, body h2, body h3, body h4, body h5, body h6, body blockquote, body td, body th, body dt, body dd";
    const css = [
      `:root { color-scheme: ${einkMode ? "light" : "light dark"}; }`,
      "body {",
      `  background-color: ${appearanceColors.background} !important;`,
      `  color: ${appearanceColors.textColor} !important;`,
      `  font-size: ${size}px !important;`,
      `  line-height: ${lineHeight} !important;`,
      fontFamilyCss ? `  font-family: ${fontFamilyCss} !important;` : "",
      `  text-align: ${textAlign};`,
      "}",
      "p, div, span, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, dt, dd {",
      `  color: ${appearanceColors.textColor} !important;`,
      "}",
      `a, a:link, a:visited { color: ${appearanceColors.linkColor} !important;${einkMode ? " text-decoration: underline !important;" : ""} }`,
      `::selection { background: ${appearanceColors.selectionBg} !important;${einkMode ? " color: #ffffff !important;" : ""} }`,
      "img { max-width: 100% !important; height: auto !important; }",
      customFontEnabled && customFontFamily ? `${customFontSelectors} { font-family: ${fontFamilyCss} !important; }
body pre, body pre *, body code, body code *, body kbd, body kbd *, body samp, body samp *, body math, body math *, body svg, body svg * { font-family: revert !important; }` : "",
      einkMode ? "*, *::before, *::after { animation: none !important; transition: none !important; box-shadow: none !important; backdrop-filter: none !important; scroll-behavior: auto !important; }" : ""
    ].join("\n");
    this.view.renderer?.setStyles?.(css);
    this.view.renderer?.render?.();
    this.view.style.backgroundColor = appearanceColors.background;
    readerContainer.style.backgroundColor = appearanceColors.background;
  }
};

// src/epub/EpubSearch.ts
var import_obsidian18 = require("obsidian");
function normalizeEpubSearchResult(raw, label = "") {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const item = raw;
  const cfi = typeof item.cfi === "string" ? item.cfi : typeof item.value === "string" ? item.value : "";
  const excerptValue = item.excerpt;
  let excerpt = "";
  if (typeof excerptValue === "string") {
    excerpt = excerptValue;
  } else if (excerptValue && typeof excerptValue === "object") {
    const parts = excerptValue;
    excerpt = [parts.pre, parts.match, parts.post].filter((part) => typeof part === "string").join("");
  } else if (typeof item.text === "string") {
    excerpt = item.text;
  }
  if (!cfi && !excerpt) {
    return null;
  }
  return {
    cfi,
    excerpt,
    label: label || (typeof item.label === "string" ? item.label : void 0)
  };
}
var pending = /* @__PURE__ */ new WeakMap();
function snippet(text2, query) {
  const pos = Math.max(0, text2.toLowerCase().indexOf(query.toLowerCase()));
  const start = Math.max(0, Math.min(pos - 48, text2.length - 120));
  return (start ? "\u2026" : "") + text2.slice(start, start + 120) + (start + 120 < text2.length ? "\u2026" : "");
}
var EpubSearchController = class {
  constructor(containerEl, host) {
    this.containerEl = containerEl;
    this.host = host;
    this.token = 0;
    this.composing = false;
  }
  render(initialQuery = "") {
    const box = this.containerEl.createDiv({ cls: "yh-epub-search-box" });
    const bar = box.createDiv({ cls: "yh-reader-search-bar" });
    const input = this.input = bar.createEl("input", {
      cls: "yh-epub-search-input",
      attr: { type: "text", placeholder: "\u641C\u7D22\u5168\u6587", "aria-label": "\u641C\u7D22\u5168\u6587" }
    });
    this.action = bar.createEl("button");
    this.status = box.createDiv({ cls: "yh-reader-status", attr: { role: "status" } });
    this.results = box.createDiv({ cls: "yh-epub-search-results" });
    this.action.addEventListener("click", () => {
      if (!this.active && this.timer === void 0) input.value = "";
      this.cancel();
      input.focus();
    });
    input.addEventListener("compositionstart", () => {
      this.composing = true;
      this.cancel();
    });
    input.addEventListener("compositionend", () => {
      this.composing = false;
      this.schedule();
    });
    input.addEventListener("input", () => this.schedule());
    input.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (!event.isComposing && event.key === "Enter") this.schedule(0);
    });
    input.value = initialQuery;
    this.schedule();
  }
  focus() {
    this.input.focus();
  }
  dispose() {
    this.cancel();
  }
  busy(running) {
    const label = running ? "\u505C\u6B62\u641C\u7D22" : "\u6E05\u7A7A\u641C\u7D22";
    this.action.setAttribute("aria-label", label);
    this.action.title = label;
    (0, import_obsidian18.setIcon)(this.action, running ? "square" : "x");
  }
  cancel() {
    this.token++;
    window.clearTimeout(this.timer);
    this.timer = void 0;
    this.marked?.clearSearch?.();
    this.marked = void 0;
    this.active = void 0;
    this.results.empty();
    this.status.setText("");
    this.busy(false);
  }
  schedule(delay = 300) {
    this.cancel();
    const query = this.input.value.trim();
    const view = this.host.getFoliateView();
    if (!view || !query || this.composing) return;
    const token = this.token;
    this.busy(true);
    this.status.setText("\u641C\u7D22\u4E2D\u2026");
    this.timer = window.setTimeout(() => {
      this.timer = void 0;
      this.active = view;
      const prior = pending.get(view) ?? Promise.resolve();
      pending.set(view, prior.then(async () => {
        if (token !== this.token) return;
        try {
          this.marked = view;
          await this.search(view, query, token);
        } catch {
          if (token === this.token) {
            this.results.empty();
            this.status.setText("\u641C\u7D22\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5");
          }
          view.clearSearch?.();
        } finally {
          if (token !== this.token) view.clearSearch?.();
          else {
            this.active = void 0;
            this.busy(false);
          }
        }
      }));
    }, delay);
  }
  async search(view, query, token) {
    if (!view.search) {
      let found = false;
      for (const { doc } of this.host.getSearchContents()) {
        const text2 = doc?.body?.innerText ?? "";
        if (text2.toLowerCase().includes(query.toLowerCase())) {
          this.results.createDiv({ text: snippet(text2, query) });
          found = true;
        }
      }
      this.status.setText(found ? "\u4EC5\u5F53\u524D\u52A0\u8F7D\u5185\u5BB9" : "\u5F53\u524D\u52A0\u8F7D\u5185\u5BB9\u65E0\u5339\u914D");
      return;
    }
    let count = 0;
    let label = "";
    for await (const batch of view.search({ query })) {
      if (token !== this.token) return;
      const group = batch;
      for (const raw of group?.subitems ?? [batch]) {
        const hit = normalizeEpubSearchResult(raw, group?.label);
        if (!hit) continue;
        if (++count > 100) {
          this.status.setText("\u4EC5\u663E\u793A\u524D 100 \u6761");
          return;
        }
        if (hit.label && hit.label !== label) {
          label = hit.label;
          this.results.createDiv({ cls: "yh-reader-status", text: label });
        }
        const btn = this.results.createEl("button", { cls: "yh-epub-search-result", text: snippet(hit.excerpt || query, query) });
        btn.disabled = !hit.cfi;
        btn.addEventListener("click", () => this.host.onNavigate(hit.cfi));
      }
      this.status.setText("\u641C\u7D22\u4E2D \xB7 " + count);
    }
    this.status.setText(count ? count + " \u6761\u7ED3\u679C" : "\u672A\u627E\u5230\u5339\u914D\u5185\u5BB9");
  }
};

// src/epub/EpubSelectionController.ts
var SELECTION_SYNC_RETRY_DELAY_MS = 120;
var EpubSelectionController = class {
  constructor(host) {
    this.host = host;
    this.cleanups = /* @__PURE__ */ new Map();
  }
  attach(doc, sectionIndex) {
    if (this.cleanups.has(doc)) {
      return;
    }
    let pendingFrame = 0;
    let pendingRetry = 0;
    const scheduleEmit = () => {
      if (pendingFrame) {
        window.cancelAnimationFrame(pendingFrame);
      }
      pendingFrame = window.requestAnimationFrame(() => {
        pendingFrame = 0;
        if (!this.emit(doc, sectionIndex)) {
          if (pendingRetry) {
            window.clearTimeout(pendingRetry);
          }
          pendingRetry = window.setTimeout(() => {
            pendingRetry = 0;
            this.emit(doc, sectionIndex);
          }, SELECTION_SYNC_RETRY_DELAY_MS);
        }
      });
    };
    const eventOptions = { capture: true };
    const win = doc.defaultView;
    for (const eventName of ["selectionchange", "mouseup", "pointerup", "touchend", "keyup", "contextmenu"]) {
      doc.addEventListener(eventName, scheduleEmit, eventOptions);
    }
    for (const eventName of ["mouseup", "pointerup", "touchend"]) {
      win?.addEventListener(eventName, scheduleEmit, eventOptions);
    }
    this.cleanups.set(doc, () => {
      if (pendingFrame) window.cancelAnimationFrame(pendingFrame);
      if (pendingRetry) window.clearTimeout(pendingRetry);
      for (const eventName of ["selectionchange", "mouseup", "pointerup", "touchend", "keyup", "contextmenu"]) {
        doc.removeEventListener(eventName, scheduleEmit, true);
      }
      for (const eventName of ["mouseup", "pointerup", "touchend"]) {
        win?.removeEventListener(eventName, scheduleEmit, true);
      }
    });
  }
  dispose() {
    for (const cleanup of this.cleanups.values()) {
      cleanup();
    }
    this.cleanups.clear();
  }
  emit(doc, sectionIndex) {
    const view = this.host.getFoliateView();
    const selection = doc.getSelection?.() ?? doc.defaultView?.getSelection?.();
    if (!view?.getCFI || !selection || selection.isCollapsed || selection.rangeCount === 0) {
      return false;
    }
    const range = selection.getRangeAt(0);
    const text2 = selection.toString().trim();
    if (!text2) {
      return false;
    }
    let cfiRange = "";
    try {
      cfiRange = normalizeCfi(view.getCFI(sectionIndex, range.cloneRange()));
    } catch (error) {
      console.warn("yh-inklight: EPUB selection CFI failed", { sectionIndex, error });
    }
    if (!cfiRange) {
      return false;
    }
    const rect = this.createViewportRect(doc, range);
    if (!rect) {
      return false;
    }
    this.host.onSelection({ doc, range: range.cloneRange(), text: text2, cfiRange, rect });
    return true;
  }
  createViewportRect(doc, range) {
    const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
    const rawRect = rects[rects.length - 1] ?? range.getBoundingClientRect();
    if (!rawRect || rawRect.width <= 0 || rawRect.height <= 0) {
      return null;
    }
    const frame = this.host.getIframeForDocument(doc);
    const frameRect = frame?.getBoundingClientRect();
    if (!frameRect) {
      return new DOMRect(rawRect.left, rawRect.top, rawRect.width, rawRect.height);
    }
    return new DOMRect(
      rawRect.left + frameRect.left,
      rawRect.top + frameRect.top,
      rawRect.width,
      rawRect.height
    );
  }
};

// src/epub/EpubNavigationController.ts
var ARROW_SCROLL_DISTANCE = 80;
function getEpubWheelDistance(event, viewportSize) {
  if (!Number.isFinite(event.deltaY)) return 0;
  const unit = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? 80 : 1;
  const limit = Math.min(120, viewportSize / 4);
  return Math.sign(event.deltaY) * Math.min(Math.abs(event.deltaY * unit), limit);
}
function isEditingTarget(target) {
  const element = target;
  if (typeof element?.closest !== "function") return false;
  return element.isContentEditable || Boolean(element.closest(
    "input, textarea, select, button, [role='textbox'], [role='combobox'], [role='slider']"
  ));
}
var EpubNavigationController = class {
  constructor(host) {
    this.host = host;
    this.containerCleanup = null;
    this.documentCleanups = /* @__PURE__ */ new Map();
    this.sectionTransition = null;
  }
  attachContainer(container) {
    this.containerCleanup?.();
    container.tabIndex = 0;
    this.containerCleanup = this.listen(container);
  }
  attachDocument(doc) {
    if (this.documentCleanups.has(doc)) return;
    const removeListeners = this.listen(doc);
    const cleanup = () => {
      removeListeners();
      doc.defaultView?.removeEventListener("pagehide", cleanup);
      this.documentCleanups.delete(doc);
    };
    doc.defaultView?.addEventListener("pagehide", cleanup, { once: true });
    this.documentCleanups.set(doc, cleanup);
  }
  disposeDocuments() {
    this.sectionTransition = null;
    for (const cleanup of this.documentCleanups.values()) cleanup();
    this.documentCleanups.clear();
  }
  dispose() {
    this.disposeDocuments();
    this.containerCleanup?.();
    this.containerCleanup = null;
  }
  listen(target) {
    const keydown = (event) => this.handleKeydown(event);
    const wheel = (event) => {
      const wheelEvent = event;
      if (wheelEvent.defaultPrevented || wheelEvent.ctrlKey || wheelEvent.metaKey || wheelEvent.altKey || wheelEvent.shiftKey || isEditingTarget(wheelEvent.target)) return;
      if (this.host.getFlow() === "scrolled") this.handleScrolledWheel(wheelEvent);
      else this.host.onWheel(wheelEvent);
    };
    target.addEventListener("keydown", keydown, { capture: true });
    target.addEventListener("wheel", wheel, { capture: true, passive: false });
    return () => {
      target.removeEventListener("keydown", keydown, { capture: true });
      target.removeEventListener("wheel", wheel, { capture: true });
    };
  }
  handleScrolledWheel(event) {
    const view = this.host.getView();
    const renderer = view?.renderer;
    if (!view || !renderer?.scrolled) return;
    const { containerPosition: position, size, viewSize } = renderer;
    if (typeof position !== "number" || !Number.isFinite(position) || typeof size !== "number" || !Number.isFinite(size) || size <= 0 || typeof viewSize !== "number" || !Number.isFinite(viewSize) || viewSize <= 0) return;
    const distance = getEpubWheelDistance(event, size);
    if (!distance) return;
    event.preventDefault();
    event.stopPropagation();
    if (this.sectionTransition) return;
    this.host.onNavigate();
    const start = Math.abs(position);
    const end = Math.max(0, viewSize - size);
    const next = Math.max(0, Math.min(end, start + distance));
    const atBoundary = distance < 0 ? start <= 1 : end - start <= 1;
    if (!atBoundary) {
      renderer.containerPosition = renderer.scrollProp === "scrollLeft" ? -next : next;
      return;
    }
    const action = distance < 0 ? view.prev : view.next;
    if (!action) return;
    const transition = {};
    this.sectionTransition = transition;
    void Promise.resolve().then(() => {
      if (this.sectionTransition === transition && this.host.getView() === view && this.host.getFlow() === "scrolled") return action.call(view, Math.abs(distance));
    }).catch((error) => {
      console.warn("yh-inklight: EPUB wheel chapter navigation failed", error);
    }).finally(() => {
      if (this.sectionTransition === transition) this.sectionTransition = null;
    });
  }
  handleKeydown(event) {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || isEditingTarget(event.target)) return;
    const view = this.host.getView();
    if (!view) return;
    const backwards = event.key === "ArrowLeft" || event.key === "ArrowUp";
    const forwards = event.key === "ArrowRight" || event.key === "ArrowDown";
    if (!backwards && !forwards) return;
    const action = backwards ? view.prev ?? view.goLeft : view.next ?? view.goRight;
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    this.host.onNavigate();
    const distance = this.host.getFlow() === "scrolled" ? ARROW_SCROLL_DISTANCE : void 0;
    void Promise.resolve().then(() => action.call(view, distance)).catch((error) => {
      console.warn("yh-inklight: EPUB keyboard navigation failed", error);
    });
  }
};

// src/epub/EpubReadingSettingsModal.ts
var import_obsidian19 = require("obsidian");
var FONT_FAMILIES = [
  { id: "publisher", label: "\u8DDF\u968F\u4E66\u7C4D" },
  { id: "serif", label: "\u886C\u7EBF\u5B57\u4F53" },
  { id: "sans", label: "\u65E0\u886C\u7EBF\u5B57\u4F53" },
  { id: "kaiti", label: "\u6977\u4F53" }
];
var EpubReadingSettingsModal = class extends import_obsidian19.Modal {
  constructor(app, profile, onChange, onReset) {
    super(app);
    this.onChange = onChange;
    this.onReset = onReset;
    this.draft = { ...profile };
  }
  onOpen() {
    this.titleEl.setText("\u9605\u8BFB\u6392\u7248");
    this.render();
  }
  render() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createDiv({
      cls: "setting-item-description",
      text: "\u4FEE\u6539\u4F1A\u7ACB\u5373\u5E94\u7528\u5230\u5F53\u524D EPUB\uFF0C\u5E76\u4FDD\u5B58\u4E3A\u5F53\u524D\u8BBE\u5907\u7684\u9605\u8BFB\u6392\u7248\u3002"
    });
    new import_obsidian19.Setting(contentEl).setName("\u5B57\u4F53").addDropdown((dropdown) => {
      for (const family of FONT_FAMILIES) dropdown.addOption(family.id, family.label);
      dropdown.setValue(this.draft.fontFamily).onChange((value) => {
        this.update({ fontFamily: value });
      });
    });
    new import_obsidian19.Setting(contentEl).setName("\u542F\u7528\u672C\u673A\u5B57\u4F53").setDesc("\u8F93\u5165\u7535\u8111\u4E2D\u5DF2\u5B89\u88C5\u7684\u5B57\u4F53\u540D\u79F0\uFF1B\u627E\u4E0D\u5230\u65F6\u4F1A\u81EA\u52A8\u56DE\u9000\u3002\u5173\u95ED\u540E\u4ECD\u4FDD\u7559\u540D\u79F0\u3002").addToggle((toggle) => {
      toggle.setValue(this.draft.customFontEnabled === true).onChange((value) => {
        this.update({ customFontEnabled: value });
      });
    });
    new import_obsidian19.Setting(contentEl).setName("\u672C\u673A\u5B57\u4F53\u540D\u79F0").setDesc("\u4F8B\u5982 Microsoft YaHei\u3001LXGW WenKai\uFF1B\u53EA\u586B\u5199\u4E00\u4E2A\u5B57\u4F53\u540D\u79F0\uFF0C\u6700\u591A 128 \u4E2A\u5B57\u7B26\u3002").addText((text2) => {
      text2.setPlaceholder("Microsoft YaHei").setValue(this.draft.customFontFamily ?? "").onChange((value) => this.update({ customFontFamily: value }));
      text2.inputEl.addEventListener("blur", () => this.commitCustomFontFamily());
    });
    new import_obsidian19.Setting(contentEl).setName("\u5B57\u53F7").setDesc(`${this.draft.fontSize}px`).addSlider((slider) => {
      slider.setLimits(12, 28, 1).setValue(this.draft.fontSize).setDynamicTooltip().onChange((value) => {
        this.update({ fontSize: value });
      });
    });
    new import_obsidian19.Setting(contentEl).setName("\u884C\u8DDD").setDesc(this.draft.lineHeight.toFixed(1)).addSlider((slider) => {
      slider.setLimits(1.4, 2.2, 0.1).setValue(this.draft.lineHeight).setDynamicTooltip().onChange((value) => {
        this.update({ lineHeight: value });
      });
    });
    new import_obsidian19.Setting(contentEl).setName("\u6B63\u6587\u5BBD\u5EA6").setDesc(`${this.draft.contentWidth}px`).addSlider((slider) => {
      slider.setLimits(520, 1e3, 10).setValue(this.draft.contentWidth).setDynamicTooltip().onChange((value) => {
        this.update({ contentWidth: value });
      });
    });
    new import_obsidian19.Setting(contentEl).setName("\u5BF9\u9F50").addDropdown((dropdown) => {
      dropdown.addOption("start", "\u8DDF\u968F\u4E66\u7C4D");
      dropdown.addOption("justify", "\u4E24\u7AEF\u5BF9\u9F50");
      dropdown.setValue(this.draft.textAlign).onChange((value) => {
        this.update({ textAlign: value });
      });
    });
    new import_obsidian19.Setting(contentEl).setName("\u9605\u8BFB\u6D41\u6A21\u5F0F").addDropdown((dropdown) => {
      dropdown.addOption("scrolled", "\u6EDA\u52A8");
      dropdown.addOption("paginated", "\u5206\u9875");
      dropdown.setValue(this.draft.flow).onChange((value) => {
        this.update({ flow: value });
      });
    });
    new import_obsidian19.Setting(contentEl).setName("\u9605\u8BFB\u4E3B\u9898").addDropdown((dropdown) => {
      for (const theme of EPUB_READING_THEMES) dropdown.addOption(theme.id, theme.label);
      dropdown.setValue(this.draft.theme).onChange((value) => {
        this.update({ theme: value });
      });
    });
    new import_obsidian19.Setting(contentEl).setName("\u7535\u5B50\u58A8\u6C34\u6A21\u5F0F").setDesc("\u4F7F\u7528\u7EAF\u9ED1\u767D\u3001\u9AD8\u5BF9\u6BD4\u3001\u65E0\u52A8\u753B\u548C\u65E0\u9634\u5F71\u7684 EPUB \u9605\u8BFB\u754C\u9762\uFF1B\u4E0D\u6539\u53D8 Obsidian \u5168\u5C40\u4E3B\u9898\u3002").addToggle((toggle) => {
      toggle.setValue(this.draft.einkMode === true).onChange((value) => {
        this.update({ einkMode: value });
      });
    });
    new import_obsidian19.Setting(contentEl).setName("\u6062\u590D\u9ED8\u8BA4\u6392\u7248").setDesc("\u6062\u590D\u4E3A\u58A8\u5149\u7684\u9ED8\u8BA4\u9605\u8BFB\u6392\u7248").addButton((button) => {
      button.setTooltip("\u6062\u590D\u9ED8\u8BA4\u6392\u7248");
      (0, import_obsidian19.setIcon)(button.buttonEl, "rotate-ccw");
      button.onClick(async () => {
        this.draft = { ...await this.onReset() };
        this.render();
      });
    });
  }
  update(patch) {
    this.draft = { ...this.draft, ...patch };
    void this.onChange(this.draft);
  }
  commitCustomFontFamily() {
    this.draft = normalizeEpubReadingProfile(this.draft);
    void this.onChange(this.draft);
  }
};

// src/epub/BookCoverCache.ts
var DATABASE_NAME = "yh-inklight-local-v1";
var STORE_NAME = "book-covers";
var MAX_COVERS = 100;
var MAX_BYTES = 32 * 1024 * 1024;
var SAFE_IMAGE_MIMES = /* @__PURE__ */ new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/bmp"]);
function coverCacheKey(vaultKey, path) {
  return `${encodeURIComponent(vaultKey)}:${path.replace(/\\/g, "/").replace(/^\/+/, "")}`;
}
function coverIsUsable(record, sourceMtime) {
  return record.sourceMtime === sourceMtime && SAFE_IMAGE_MIMES.has(record.mime) && record.blob instanceof Blob && record.byteSize === record.blob.size && record.byteSize > 0 && record.byteSize <= MAX_BYTES;
}
function coverEvictions(records2) {
  const ordered = [...records2].sort((a3, b3) => a3.lastAccess - b3.lastAccess || a3.key.localeCompare(b3.key));
  const evicted = [];
  let bytes = ordered.reduce((total, record) => total + record.byteSize, 0);
  while (ordered.length > MAX_COVERS || bytes > MAX_BYTES) {
    const oldest = ordered.shift();
    if (!oldest) break;
    evicted.push(oldest.key);
    bytes -= oldest.byteSize;
  }
  return evicted;
}
async function extractFoliateCover(book) {
  if (typeof book?.getCover !== "function") return null;
  try {
    const cover = await book.getCover();
    if (!(cover instanceof Blob) || cover.size === 0 || cover.size > MAX_BYTES) return null;
    if (SAFE_IMAGE_MIMES.has(cover.type.toLowerCase())) return cover;
    if (cover.type && cover.type.toLowerCase() !== "application/octet-stream") return null;
    const signature = new Uint8Array(await cover.slice(0, 16).arrayBuffer());
    const mime = detectBitmapMime(signature);
    return mime ? new Blob([cover], { type: mime }) : null;
  } catch (error) {
    console.warn("yh-inklight: book cover unavailable", error);
    return null;
  }
}
function detectBitmapMime(bytes) {
  const ascii = (start, value) => [...value].every((letter, index) => bytes[start + index] === letter.charCodeAt(0));
  if (bytes[0] === 137 && ascii(1, "PNG\r\n\n")) return "image/png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (ascii(0, "GIF87a") || ascii(0, "GIF89a")) return "image/gif";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  if (ascii(4, "ftypavif") || ascii(4, "ftypavis")) return "image/avif";
  if (ascii(0, "BM")) return "image/bmp";
  return null;
}
function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function transactionDone(transaction) {
  const done = new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  void done.catch(() => void 0);
  return done;
}
var BookCoverCache = class {
  constructor(vaultKey, factory) {
    this.vaultKey = vaultKey;
    this.factory = factory;
    this.databasePromise = null;
    this.closed = false;
    this.warned = false;
  }
  async database() {
    if (this.closed || !this.factory) throw new Error("IndexedDB unavailable");
    if (!this.databasePromise) {
      this.databasePromise = new Promise((resolve, reject) => {
        const request = this.factory.open(DATABASE_NAME, 1);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(STORE_NAME)) {
            request.result.createObjectStore(STORE_NAME, { keyPath: "key" });
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => {
            db.close();
            this.databasePromise = null;
          };
          if (this.closed) db.close();
          resolve(db);
        };
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("IndexedDB open blocked"));
      });
    }
    return this.databasePromise;
  }
  async put(path, sourceMtime, blob) {
    if (!Number.isFinite(sourceMtime) || !SAFE_IMAGE_MIMES.has(blob.type.toLowerCase()) || blob.size === 0 || blob.size > MAX_BYTES) return false;
    try {
      const database = await this.database();
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(transaction);
      const store = transaction.objectStore(STORE_NAME);
      const record = {
        key: coverCacheKey(this.vaultKey, path),
        sourceMtime,
        mime: blob.type.toLowerCase(),
        blob,
        byteSize: blob.size,
        lastAccess: Date.now()
      };
      await requestResult(store.put(record));
      const all = await requestResult(store.getAll());
      for (const key of coverEvictions(all)) store.delete(key);
      await done;
      return true;
    } catch (error) {
      this.warn(error);
      return false;
    }
  }
  async getMany(files) {
    const result = /* @__PURE__ */ new Map();
    if (files.length === 0) return result;
    try {
      const database = await this.database();
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(transaction);
      const store = transaction.objectStore(STORE_NAME);
      const requested = new Map(files.map(({ path, mtime }) => [coverCacheKey(this.vaultKey, path), { path, mtime }]));
      const now = Date.now();
      const records2 = await Promise.all(Array.from(requested.keys(), (key) => requestResult(store.get(key))));
      for (const record of records2) {
        if (!record) continue;
        const file = requested.get(record.key);
        if (!file) continue;
        if (!coverIsUsable(record, file.mtime)) {
          store.delete(record.key);
          continue;
        }
        result.set(file.path, record.blob);
        store.put({ ...record, lastAccess: now });
      }
      await done;
    } catch (error) {
      this.warn(error);
    }
    return result;
  }
  async remove(path) {
    try {
      const database = await this.database();
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(transaction);
      transaction.objectStore(STORE_NAME).delete(coverCacheKey(this.vaultKey, path));
      await done;
    } catch (error) {
      this.warn(error);
    }
  }
  async removeUnder(folderPath) {
    try {
      const database = await this.database();
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const done = transactionDone(transaction);
      const store = transaction.objectStore(STORE_NAME);
      const prefix = `${coverCacheKey(this.vaultKey, folderPath).replace(/\/+$/, "")}/`;
      const keys = await requestResult(store.getAllKeys());
      for (const key of keys) {
        if (typeof key === "string" && key.startsWith(prefix)) store.delete(key);
      }
      await done;
    } catch (error) {
      this.warn(error);
    }
  }
  async close() {
    this.closed = true;
    if (!this.databasePromise) return;
    try {
      (await this.databasePromise).close();
    } catch {
    }
    this.databasePromise = null;
  }
  warn(error) {
    if (this.warned || this.closed) return;
    this.warned = true;
    console.warn("yh-inklight: local cover cache unavailable; using placeholders", error);
  }
};

// src/epub/EpubReaderView.ts
var EPUB_READER_VIEW_TYPE = "inklight-epub-reader";
var READING_TIME_FLUSH_INTERVAL_MS = 6e4;
var WHEEL_DEBOUNCE_MS = 400;
var PROGRESS_SAVE_DEBOUNCE_MS = 2e3;
var EpubReaderView = class extends import_obsidian20.FileView {
  // ================================================================
  // 构造 & 生命周期
  // ================================================================
  constructor(leaf, store, settings, refreshAnnotations, offerAnnotationUndo, getReadingProfile, saveReadingProfile, resetReadingProfile, coverCache, refreshLibrary, openOverview, reviewReady) {
    super(leaf);
    this.openOverview = openOverview;
    this.reviewReady = reviewReady;
    // ---- foliate 实例 ----
    this.foliateView = null;
    this.layoutController = null;
    /** 最近一次 foliate load 事件的 section doc，供侧栏全文搜索使用（getContents 不可靠时的可靠来源） */
    this.currentLoadedDoc = null;
    // 跟踪 foliate 高亮层实际已渲染的标注（id → 渲染时传入 foliate 的 meta）。
    // 全量刷新时据此 remove，不依赖 sidecar 缓存——否则外部删除（侧栏）后被删的标注无法从 foliate 层移除。
    this.renderedAnnotationMeta = /* @__PURE__ */ new Map();
    this.currentCfi = "";
    this.currentSectionIndex = 0;
    // ---- 状态 ----
    this.outline = [];
    this.reviewCache = /* @__PURE__ */ new Map();
    this.currentHref = "";
    this.chapterButtons = [];
    this.previews = new EpubPreviews();
    this.jumps = [];
    this.navigating = false;
    this.tocEntries = [];
    this.currentChapter = "";
    this.currentPercent = 0;
    this.currentFlowMode = "scrolled";
    this.currentFontSize = 16;
    this.currentLineHeight = 1.7;
    this.currentContentWidth = 760;
    this.currentFontFamily = "publisher";
    this.currentCustomFontEnabled = false;
    this.currentCustomFontFamily = "";
    this.currentEinkMode = false;
    this.currentTextAlign = "start";
    this.currentTheme = "obsidian";
    this.sidebarOpen = false;
    this.activeSidebarTab = "toc";
    this.searchController = null;
    this.contextMenuEl = null;
    this.lastSelectedCfiRange = "";
    this.lastSelectedText = "";
    this.canvasSendBtn = null;
    // ---- 定时器 / 追踪 ----
    this.clock = new EpubProgressManager();
    this.bookSession = 0;
    this.progressFile = null;
    this.lastSaved = "";
    this.readingTimeFlushTimer = null;
    this.progressSaveTimer = null;
    this.wheelDebounceTimer = null;
    this.profileSaveTimer = null;
    this.contextMenuDismissTimer = null;
    this.resizeRestoreTimer = null;
    this.resizeObserver = null;
    this.annotationsDirty = false;
    this.restoreAnchor = "";
    /**
     * 销毁当前浮动上下文菜单。
     */
    this.contextMenuOutsideHandler = null;
    this.handleLink = (event) => {
      const href = event.detail?.href;
      if (href && !event.defaultPrevented && event.cancelable) {
        event.preventDefault();
        void this.jump(href);
      }
    };
    this.handleFoliateLoad = (event) => {
      const detail = event.detail;
      const doc = detail?.doc;
      if (!doc) {
        return;
      }
      const index = typeof detail.index === "number" ? detail.index : this.currentSectionIndex;
      this.currentLoadedDoc = doc;
      for (const [key, result] of this.reviewCache) if (!result) this.reviewCache.delete(key);
      if (this.file) this.reviewReady?.(this.file.path);
      stripScriptsFromDocument(doc);
      void inlineBlockedStylesheets({ document: doc });
      this.previews.attach(this.app, doc, this.currentEinkMode);
      this.selectionController.attach(doc, index);
      this.navigationController.attachDocument(doc);
      this.handleRendered();
    };
    this.handleFoliateRelocate = (event) => {
      this.handleRelocated(event.detail ?? {});
    };
    this.handleFoliateDrawAnnotation = (event) => {
      const detail = event.detail;
      if (!detail?.annotation || typeof detail.draw !== "function") {
        return;
      }
      const color = detail.annotation.color ?? this.pluginSettings.defaultHighlightColor;
      const style2 = detail.annotation.style ?? this.pluginSettings.epubHighlightStyle;
      detail.draw((rects) => this.createAnnotationOverlay(rects, color, style2));
    };
    this.store = store;
    this.pluginSettings = settings;
    this.refreshAnnotations = refreshAnnotations;
    this.offerAnnotationUndo = offerAnnotationUndo;
    this.getReadingProfile = getReadingProfile;
    this.saveReadingProfile = saveReadingProfile;
    this.resetReadingProfile = resetReadingProfile;
    this.coverCache = coverCache;
    this.refreshLibrary = refreshLibrary;
    this.themeManager = new EpubThemeManager();
    this.selectionController = new EpubSelectionController({
      getFoliateView: () => this.foliateView,
      getIframeForDocument: (doc) => this.findIframeForDocument(doc),
      onSelection: (snapshot) => this.handleTextSelected(snapshot)
    });
    this.navigationController = new EpubNavigationController({
      getView: () => this.foliateView,
      getFlow: () => this.currentFlowMode,
      onNavigate: () => {
        this.cancelRestore();
        this.dismissContextMenu();
      },
      onWheel: (event) => this.handleWheel(event)
    });
    this.readingProfile = getReadingProfile();
    this.applyProfileState(this.readingProfile);
  }
  reviewChapter(cfi) {
    const view = this.foliateView;
    if (!view?.resolveCFI || !cfi?.startsWith("epubcfi(") || !cfi.includes("!")) return null;
    const cached = this.reviewCache.get(cfi);
    if (cached !== void 0) return cached;
    try {
      const target = view.resolveCFI(cfi);
      const doc = view.renderer?.getContents?.().find((item) => item.index === target.index)?.doc;
      const result = reviewSection(
        this.outline,
        target,
        doc ?? void 0,
        (range) => view.getProgressOf?.(target.index, range)?.tocItem?.href
      );
      this.reviewCache.set(cfi, result);
      return result;
    } catch {
      this.reviewCache.set(cfi, null);
      return null;
    }
  }
  get readingTimeSeconds() {
    return this.clock.seconds;
  }
  applyProfileState(profile) {
    this.currentFlowMode = profile.flow;
    this.currentFontSize = profile.fontSize;
    this.currentLineHeight = profile.lineHeight;
    this.currentContentWidth = profile.contentWidth;
    this.currentFontFamily = profile.fontFamily;
    this.currentCustomFontEnabled = profile.customFontEnabled === true;
    this.currentCustomFontFamily = profile.customFontFamily ?? "";
    this.currentEinkMode = profile.einkMode === true;
    this.currentTextAlign = profile.textAlign;
    this.currentTheme = profile.theme;
    this.containerEl?.toggleClass("yh-epub-eink", this.currentEinkMode);
    this.contextMenuEl?.toggleClass("yh-epub-eink-context", this.currentEinkMode);
  }
  updateReadingProfile(profile, persist = true) {
    const next = normalizeEpubReadingProfile(profile);
    const flowChanged = next.flow !== this.readingProfile.flow;
    const previousCfi = this.currentCfi;
    const view = this.foliateView;
    this.readingProfile = next;
    this.applyProfileState(next);
    this.layoutController?.setLayout(next.flow, next.contentWidth);
    this.applyFoliateAppearance();
    if (view && previousCfi) this.scheduleResizeRestore(previousCfi);
    if (flowChanged && this.toolbarEl) {
      this.renderToolbar();
    }
    if (persist) {
      this.scheduleProfileSave();
    }
  }
  scheduleProfileSave() {
    if (this.profileSaveTimer !== null) {
      window.clearTimeout(this.profileSaveTimer);
    }
    this.profileSaveTimer = window.setTimeout(() => {
      this.profileSaveTimer = null;
      void this.persistReadingProfile();
    }, 350);
  }
  async flushProfileSave() {
    if (this.profileSaveTimer === null) return;
    window.clearTimeout(this.profileSaveTimer);
    this.profileSaveTimer = null;
    await this.persistReadingProfile();
  }
  async persistReadingProfile() {
    try {
      await this.saveReadingProfile(this.readingProfile);
    } catch (error) {
      console.error("yh-inklight: EPUB reading profile save failed", error);
      new import_obsidian20.Notice("EPUB \u9605\u8BFB\u6392\u7248\u4FDD\u5B58\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u5F53\u524D\u8BBE\u5907\u7684\u6392\u7248\u8BBE\u7F6E");
    }
  }
  openReadingSettings() {
    new EpubReadingSettingsModal(
      this.app,
      this.readingProfile,
      (profile) => this.updateReadingProfile(profile),
      async () => this.resetReadingProfile()
    ).open();
  }
  /** 视图类型标识，供 Obsidian workspace 路由 */
  getViewType() {
    return EPUB_READER_VIEW_TYPE;
  }
  /** leaf 标签页显示的标题 */
  getDisplayText() {
    return this.file?.basename ?? "EPUB Reader";
  }
  /** 声明此视图可以打开 EPUB 及 foliate 支持的所有电子书格式 */
  canAcceptExtension(extension) {
    return SUPPORTED_BOOK_EXTENSIONS.includes(extension.toLowerCase());
  }
  /** 视图打开时构建 DOM 骨架 */
  async onOpen() {
    this.containerEl.addClass("yh-epub-reader");
    this.containerEl.toggleClass("yh-epub-eink", this.currentEinkMode);
    this.buildLayout();
    this.startReadingTimeTracker();
  }
  /** 视图关闭时释放 foliate 资源与定时器 */
  async onClose() {
    this.bookSession++;
    await this.finishBook();
    await this.flushProfileSave();
    this.stopReadingTimeTracker();
    this.dismissContextMenu();
    this.destroyRendition();
    this.navigationController.dispose();
  }
  // ================================================================
  // 文件加载（FileView 核心）
  // ================================================================
  /**
   * Obsidian FileView 文件加载钩子。
   * 读取 EPUB 二进制内容 → foliate-js 解析 → 渲染 → 恢复进度。
   *
   * @param file - 用户打开的 EPUB TFile
   */
  async onLoadFile(file) {
    const session = ++this.bookSession;
    await this.finishBook();
    await this.flushProfileSave();
    if (session !== this.bookSession) return;
    this.destroyRendition();
    try {
      const sourceMtime = file.stat.mtime;
      const arrayBuffer = await this.app.vault.readBinary(file);
      if (session !== this.bookSession) return;
      const view = await createFoliateView(this.readerContainerEl);
      if (session !== this.bookSession) {
        view.close?.();
        return;
      }
      this.foliateView = view;
      this.configureFoliateView(this.foliateView);
      this.registerFoliateEvents(this.foliateView);
      await openBookFromBuffer(this.foliateView, arrayBuffer, file.name);
      if (session !== this.bookSession) return;
      guardPaginatorResize(this.foliateView);
      const renderer = this.foliateView.renderer;
      if (renderer) {
        const existingParts = renderer.getAttribute("exportparts") ?? "";
        renderer.setAttribute("exportparts", [existingParts, "yh-epub-annotation-fill", "yh-epub-annotation-line"].filter(Boolean).join(","));
      }
      void this.cacheOpenedBookCover(file.path, sourceMtime, this.foliateView.book);
      this.applyFoliateLayout();
      const book = this.foliateView.book;
      this.outline = chapters(book?.toc ?? [], book?.sections ?? []);
      this.tocEntries = this.outline.filter((r3) => r3.spineIndex >= 0).sort((a3, b3) => a3.spineIndex - b3.spineIndex);
      this.resizeObserver?.observe(this.readerContainerEl);
      this.applyFoliateAppearance();
      await this.restoreProgress();
      if (session !== this.bookSession) return;
      this.progressFile = file;
      this.updateActivity();
      this.renderToolbar();
      this.renderSidebar();
    } catch (error) {
      if (session !== this.bookSession) return;
      console.error("yh-inklight: EPUB load failed", error);
      new import_obsidian20.Notice(`\u58A8\u5149 EPUB \u52A0\u8F7D\u5931\u8D25: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  async cacheOpenedBookCover(path, sourceMtime, book) {
    const cover = await extractFoliateCover(book);
    if (cover && await this.coverCache.put(path, sourceMtime, cover)) this.refreshLibrary(path);
  }
  /**
   * Obsidian FileView 文件卸载钩子。
   * flush 阅读时间并销毁 foliate-view。
   *
   * @param _file - 即将卸载的 TFile（未使用）
   */
  async onUnloadFile(_file2) {
    if (this.progressFile && _file2 !== this.progressFile) return;
    const session = ++this.bookSession;
    await this.finishBook();
    await this.flushProfileSave();
    if (session === this.bookSession) this.destroyRendition();
  }
  // ================================================================
  // 布局构建
  // ================================================================
  /**
   * 构建完整的 DOM 布局骨架：
   * 工具栏 → [侧边栏 | 阅读区] → 进度条
   */
  buildLayout() {
    this.containerEl.empty();
    this.toolbarEl = this.containerEl.createDiv({ cls: "yh-epub-toolbar" });
    const body = this.containerEl.createDiv({ cls: "yh-epub-body" });
    this.sidebarContainerEl = body.createDiv({ cls: "yh-epub-sidebar" });
    this.sidebarContainerEl.toggleClass("is-open", this.sidebarOpen);
    const sidebarTabs = this.sidebarContainerEl.createDiv({ cls: "yh-epub-sidebar-tabs" });
    const tocTab = sidebarTabs.createEl("button", {
      cls: "yh-epub-sidebar-tab is-active",
      text: "\u76EE\u5F55",
      attr: { type: "button", "data-tab": "toc" }
    });
    tocTab.addEventListener("click", () => this.setSidebarTab("toc"));
    const searchTab = sidebarTabs.createEl("button", {
      cls: "yh-epub-sidebar-tab",
      text: "\u641C\u7D22",
      attr: { type: "button", "data-tab": "search" }
    });
    searchTab.addEventListener("click", () => this.setSidebarTab("search"));
    this.sidebarContentEl = this.sidebarContainerEl.createDiv({ cls: "yh-epub-sidebar-content" });
    this.readerContainerEl = body.createDiv({ cls: "yh-epub-reader-area" });
    this.sidebarBackdropEl = body.createDiv({ cls: "yh-epub-sidebar-backdrop" });
    this.sidebarBackdropEl.addEventListener("click", () => this.setSidebarOpen(false));
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.scheduleResizeRestore());
    }
    const progress = this.containerEl.createDiv({ cls: "yh-epub-progress" });
    this.progressFill = progress.createDiv({ cls: "yh-epub-progress-bar" }).createDiv({ cls: "yh-epub-progress-fill" });
    this.progressText = progress.createDiv({ cls: "yh-epub-progress-text" });
    for (const prev of [true, false]) {
      const title = prev ? "\u4E0A\u4E00\u9875" : "\u4E0B\u4E00\u9875";
      const button = progress.createEl("button", {
        cls: "yh-epub-toolbar-btn",
        attr: { type: "button", title, "aria-label": title }
      });
      (0, import_obsidian20.setIcon)(button, prev ? "chevron-left" : "chevron-right");
      button.onclick = () => prev ? this.prevPage() : this.nextPage();
      if (prev) progress.prepend(button);
    }
    this.navigationController.attachContainer(this.readerContainerEl);
  }
  // ================================================================
  // 工具栏
  // ================================================================
  /**
   * 渲染工具栏：侧边栏切换、书名、阅读设置、搜索、翻页模式和导航按钮。
   */
  renderToolbar() {
    this.toolbarEl.empty();
    const toggleBtn = this.toolbarEl.createEl("button", {
      cls: "yh-epub-toolbar-btn",
      attr: { type: "button", title: "\u76EE\u5F55", "aria-label": "\u76EE\u5F55" }
    });
    (0, import_obsidian20.setIcon)(toggleBtn, "menu");
    const back = this.backButton = this.toolbarEl.createEl("button", {
      cls: "yh-epub-toolbar-btn",
      attr: { "aria-label": "\u56DE\u5230\u8DF3\u8F6C\u524D", title: "\u56DE\u5230\u8DF3\u8F6C\u524D" }
    });
    (0, import_obsidian20.setIcon)(back, "arrow-left");
    back.hidden = !this.canJumpBack();
    back.addEventListener("click", () => this.jumpBack());
    toggleBtn.addEventListener("click", () => this.toggleSidebar());
    this.toolbarEl.createDiv({
      cls: "yh-epub-toolbar-title",
      text: this.file?.basename ?? "",
      attr: { title: this.file?.basename ?? "" }
    });
    const settingsBtn = this.toolbarEl.createEl("button", {
      cls: "yh-epub-toolbar-btn",
      attr: { type: "button", title: "\u9605\u8BFB\u6392\u7248\u8BBE\u7F6E", "aria-label": "\u9605\u8BFB\u6392\u7248\u8BBE\u7F6E" }
    });
    settingsBtn.setText("Aa");
    settingsBtn.addEventListener("click", () => this.openReadingSettings());
    const searchBtn = this.toolbarEl.createEl("button", {
      cls: "yh-epub-toolbar-btn",
      attr: { type: "button", title: "\u641C\u7D22\u5168\u6587", "aria-label": "\u641C\u7D22\u5168\u6587" }
    });
    (0, import_obsidian20.setIcon)(searchBtn, "search");
    this.toolbarEl.append(settingsBtn);
    searchBtn.addEventListener("click", () => this.openSidebarTab("search"));
    const flowBtn = this.toolbarEl.createEl("button", {
      cls: "yh-epub-toolbar-btn yh-wide-action",
      attr: { type: "button", "aria-label": "\u5207\u6362\u9605\u8BFB\u6D41", title: this.currentFlowMode === "paginated" ? "\u5207\u6362\u4E3A\u6EDA\u52A8" : "\u5207\u6362\u4E3A\u5206\u9875" }
    });
    (0, import_obsidian20.setIcon)(flowBtn, this.currentFlowMode === "paginated" ? "align-justify" : "columns");
    flowBtn.addEventListener("click", () => this.toggleFlowMode());
    const prevBtn = this.toolbarEl.createEl("button", {
      cls: "yh-epub-toolbar-btn yh-wide-action",
      attr: { type: "button", title: "\u4E0A\u4E00\u9875", "aria-label": "\u4E0A\u4E00\u9875" }
    });
    (0, import_obsidian20.setIcon)(prevBtn, "chevron-left");
    prevBtn.addEventListener("click", () => this.prevPage());
    const nextBtn = this.toolbarEl.createEl("button", {
      cls: "yh-epub-toolbar-btn yh-wide-action",
      attr: { type: "button", title: "\u4E0B\u4E00\u9875", "aria-label": "\u4E0B\u4E00\u9875" }
    });
    (0, import_obsidian20.setIcon)(nextBtn, "chevron-right");
    nextBtn.addEventListener("click", () => this.nextPage());
  }
  // ================================================================
  // 侧边栏
  // ================================================================
  /**
   * 切换侧边栏显示/隐藏。
   */
  toggleSidebar() {
    if (this.sidebarOpen && this.activeSidebarTab === "toc") this.setSidebarOpen(false);
    else this.openSidebarTab("toc");
  }
  setSidebarOpen(open) {
    this.sidebarOpen = open;
    this.sidebarContainerEl.toggleClass("is-open", open);
    this.sidebarBackdropEl.toggleClass("is-open", open);
    this.renderSidebar();
  }
  setSidebarTab(tab) {
    this.activeSidebarTab = tab;
    this.sidebarContainerEl.querySelectorAll(".yh-epub-sidebar-tab").forEach((button) => {
      button.toggleClass("is-active", button.dataset.tab === tab);
    });
    this.renderSidebar();
  }
  openSidebarTab(tab) {
    if (!this.sidebarOpen || this.activeSidebarTab !== tab) {
      this.sidebarOpen = true;
      this.sidebarContainerEl.addClass("is-open");
      this.sidebarBackdropEl.addClass("is-open");
      this.setSidebarTab(tab);
    }
    if (tab === "search") {
      this.searchController?.focus();
    }
  }
  /**
   * 渲染侧边栏内容。搜索与目录共享同一侧栏入口，避免重复搜索 UI。
   */
  renderSidebar() {
    this.searchController?.dispose();
    this.searchController = null;
    this.sidebarContentEl.empty();
    this.activeChapter = void 0;
    this.chapterButtons = [];
    if (!this.sidebarOpen) return;
    if (this.activeSidebarTab === "search") {
      this.searchController = new EpubSearchController(this.sidebarContentEl, {
        getFoliateView: () => this.foliateView,
        getSearchContents: () => this.collectFoliateDocs().map((doc) => ({ doc })),
        onNavigate: (cfi) => void this.jump(cfi, true)
      });
      this.searchController.render();
      return;
    }
    this.renderTocList();
  }
  /**
   * 渲染目录列表，点击条目跳转到对应章节。
   */
  renderTocList() {
    const root = this.sidebarContentEl;
    if (!this.outline.length) {
      root.createDiv({ cls: "yh-epub-empty", text: "\u672A\u627E\u5230\u76EE\u5F55\u4FE1\u606F\u3002" });
      return;
    }
    const input = this.outline.length > 30 ? root.createEl("input", {
      cls: "yh-epub-search-input",
      attr: { type: "search", placeholder: "\u7B5B\u9009\u76EE\u5F55", "aria-label": "\u7B5B\u9009\u76EE\u5F55" }
    }) : null;
    const status = root.createDiv({ cls: "yh-reader-status", attr: { role: "status" } });
    const list = root.createDiv({ cls: "yh-epub-toc-list" });
    this.chapterButtons = this.outline.map((entry) => {
      const item = list.createEl("button", { cls: "yh-epub-toc-item", text: entry.label, title: entry.label });
      item.disabled = !entry.href;
      item.style.paddingInlineStart = 8 + Math.min(entry.depth, 4) * 12 + "px";
      item.addEventListener("click", () => void this.jump(entry.href, true));
      return item;
    });
    const filter3 = () => {
      const visible = matchingChapters(this.outline, input?.value ?? "");
      this.chapterButtons.forEach((el, i3) => el.hidden = !visible.has(i3));
      status.setText(visible.size ? "\u663E\u793A " + visible.size + " / " + this.outline.length : "\u6CA1\u6709\u5339\u914D\u7AE0\u8282");
    };
    input?.addEventListener("input", filter3);
    filter3();
    this.markChapter();
    this.activeChapter?.scrollIntoView({ block: "nearest" });
  }
  markChapter() {
    if (!this.chapterButtons.length) return;
    const next = this.chapterButtons[currentChapterIndex(this.outline, this.currentHref, this.currentSectionIndex)];
    if (next === this.activeChapter) return;
    this.activeChapter?.removeClass("is-current");
    this.activeChapter?.removeAttribute("aria-current");
    next?.addClass("is-current");
    next?.setAttribute("aria-current", "location");
    this.activeChapter = next;
  }
  closeSidebarOnCoarsePointer() {
    if (this.containerEl.clientWidth <= 720 || window.matchMedia?.("(pointer: coarse)").matches) {
      this.setSidebarOpen(false);
    }
  }
  cancelRestore() {
    if (this.resizeRestoreTimer !== null) window.clearTimeout(this.resizeRestoreTimer);
    this.resizeRestoreTimer = null;
    this.restoreAnchor = "";
  }
  scheduleResizeRestore(anchor = this.currentCfi) {
    if (!this.foliateView || !anchor || this.navigating) return;
    if (this.resizeRestoreTimer !== null) window.clearTimeout(this.resizeRestoreTimer);
    this.restoreAnchor || (this.restoreAnchor = anchor);
    this.resizeRestoreTimer = window.setTimeout(() => {
      const cfi = this.restoreAnchor;
      this.cancelRestore();
      this.layoutController?.apply();
      if (this.foliateView && cfi) {
        void this.foliateView.goTo(cfi);
      }
    }, 120);
  }
  // ================================================================
  // 兼容旧版书签数据（运行时入口已下线）
  // ================================================================
  /**
   * 检查当前 CFI 是否已有书签。
   */
  // ================================================================
  // foliate 事件注册
  // ================================================================
  /**
   * 配置 foliate-view 的布局属性。
   */
  configureFoliateView(view) {
    this.layoutController = new EpubLayoutController(view, this.currentFlowMode, this.currentContentWidth);
    this.layoutController.initialize();
  }
  /**
   * 注册 foliate 事件：section load、位置变更、标注绘制、标注点击。
   */
  registerFoliateEvents(view) {
    view.addEventListener("link", this.handleLink);
    view.addEventListener("load", this.handleFoliateLoad);
    view.addEventListener("relocate", this.handleFoliateRelocate);
    view.addEventListener("draw-annotation", this.handleFoliateDrawAnnotation);
  }
  // ================================================================
  // 安全处理
  // ================================================================
  // （安全过滤已在 foliate load 事件中处理）
  // ================================================================
  // 选区事件 & 上下文菜单
  // ================================================================
  /**
   * 处理 foliate 文本选区事件。
   * 记录选区 CFI 和文本，在选区位置显示浮动上下文菜单。
   *
   * @param cfiRange - foliate 由 Range 生成的 CFI 范围字符串
   * @param doc - foliate load 事件提供的 section document
   */
  handleTextSelected(snapshot) {
    if (!snapshot.text) {
      this.dismissContextMenu();
      return;
    }
    this.lastSelectedCfiRange = snapshot.cfiRange;
    this.lastSelectedText = snapshot.text;
    this.showContextMenu(
      snapshot.rect.left,
      snapshot.rect.top + snapshot.rect.height,
      snapshot.text,
      snapshot.cfiRange,
      snapshot.rect.top
    );
  }
  showContextMenu(left, top, text2, cfiRange, selectionTop = top) {
    this.dismissContextMenu();
    const menu = document.body.createDiv({ cls: "yh-epub-context-menu" });
    menu.toggleClass("yh-epub-eink-context", this.currentEinkMode);
    const colorRow = menu.createDiv({ cls: "yh-epub-context-colors" });
    for (const color of ANNOTATION_COLORS) {
      const dot = colorRow.createEl("button", {
        cls: `yh-epub-context-dot yh-dot--${color}`,
        attr: {
          type: "button",
          title: `\u9AD8\u4EAE ${COLOR_LABELS[color]}`,
          "aria-label": `\u9AD8\u4EAE ${COLOR_LABELS[color]}`
        }
      });
      dot.style.background = EPUB_COLOR_MAP[color];
      dot.addEventListener("click", () => {
        void this.createHighlight(color, cfiRange, text2);
        this.dismissContextMenu();
      });
    }
    menu.createDiv({ cls: "yh-toolbar-sep" });
    const action = (label, icon, run) => {
      const button = menu.createEl("button", {
        cls: "yh-toolbar-action yh-epub-context-note-btn",
        attr: { type: "button", title: label, "aria-label": label }
      });
      (0, import_obsidian20.setIcon)(button, icon);
      button.onclick = () => {
        this.dismissContextMenu();
        run();
      };
    };
    action("\u6DFB\u52A0\u6279\u6CE8", "message-square", () => void this.openNoteModal(cfiRange, text2));
    action("\u590D\u5236", "copy", () => void navigator.clipboard.writeText(text2).then(
      () => new import_obsidian20.Notice("\u5DF2\u590D\u5236"),
      () => new import_obsidian20.Notice("\u590D\u5236\u5931\u8D25")
    ));
    if (this.openOverview) action("\u6253\u5F00\u603B\u89C8", "list", this.openOverview);
    document.body.appendChild(menu);
    const clampedLeft = Math.max(8, Math.min(left, window.innerWidth - menu.offsetWidth - 8));
    const clampedTop = Math.max(8, Math.min(top + 8, window.innerHeight - menu.offsetHeight - 8));
    menu.style.left = `${clampedLeft}px`;
    menu.style.top = `${clampedTop}px`;
    this.contextMenuEl = menu;
    this.undock = dockSelection(menu, () => ({ top: selectionTop, bottom: top }));
    this.containerEl.addClass("yh-selecting");
    this.contextMenuOutsideHandler = (ev) => {
      if (this.contextMenuEl && ev.target instanceof Node && !this.contextMenuEl.contains(ev.target)) {
        this.dismissContextMenu();
      }
    };
    window.setTimeout(() => {
      if (this.contextMenuOutsideHandler) {
        document.addEventListener("pointerdown", this.contextMenuOutsideHandler, true);
      }
    }, 0);
    this.contextMenuDismissTimer = window.setTimeout(() => {
      this.dismissContextMenu();
    }, 8e3);
  }
  dismissContextMenu() {
    if (this.contextMenuDismissTimer !== null) {
      window.clearTimeout(this.contextMenuDismissTimer);
      this.contextMenuDismissTimer = null;
    }
    if (this.contextMenuOutsideHandler) {
      document.removeEventListener("pointerdown", this.contextMenuOutsideHandler, true);
      this.contextMenuOutsideHandler = null;
    }
    if (this.contextMenuEl) {
      this.undock?.();
      this.undock = void 0;
      this.containerEl.removeClass("yh-selecting");
      this.contextMenuEl.remove();
      this.contextMenuEl = null;
    }
  }
  // ================================================================
  // 标注 CRUD
  // ================================================================
  /**
   * 在当前选区创建指定颜色的高亮标注。
   * 将标注保存到 sidecar 并渲染到 foliate 高亮层。
   *
   * @param color - 高亮颜色
   * @param cfiRange - CFI 范围
   * @param text - 选中的文本
   */
  async createHighlight(color, cfiRange, text2) {
    if (!this.file || !this.foliateView) {
      return;
    }
    const chapter = this.currentChapter;
    const style2 = this.pluginSettings.epubHighlightStyle;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const id = crypto.randomUUID();
    const annotation = {
      id,
      type: "epub-highlight",
      color,
      style: style2,
      anchor: { cfiRange, chapter, selectedText: text2 },
      createdAt: now
    };
    try {
      await this.store.addEpubHighlight(this.file, annotation);
      this.renderAnnotationOnRendition(annotation);
      if (this.file) this.refreshAnnotations(this.file);
      this.offerAnnotationUndo(this.file, annotation.id, "\u9AD8\u4EAE");
    } catch (error) {
      console.error("yh-inklight: EPUB highlight creation failed", error);
      new import_obsidian20.Notice("\u753B\u7EBF\u521B\u5EFA\u5931\u8D25");
    }
  }
  /**
   * 打开标注弹窗，让用户输入笔记内容后保存为 EpubCommentAnnotation。
   *
   * @param cfiRange - CFI 范围
   * @param text - 选中的文本
   */
  openNoteModal(cfiRange, text2) {
    if (!this.file || !this.foliateView) {
      return;
    }
    const chapter = this.currentChapter;
    new EpubNoteModal(
      this.app,
      text2,
      this.pluginSettings.annotationTags,
      {
        color: this.pluginSettings.defaultHighlightColor,
        style: this.pluginSettings.epubHighlightStyle
      },
      async (result) => {
        if (!result.note.trim()) {
          return;
        }
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const annotation = {
          id: crypto.randomUUID(),
          type: "epub-comment",
          color: result.color,
          style: result.style,
          anchor: { cfiRange, chapter, selectedText: text2 },
          note: result.note.trim(),
          tagId: result.tagId,
          tagLabelSnapshot: result.tagLabelSnapshot,
          // 保留旧字段，便于旧版插件读取内置标签。
          noteType: result.tagId ? legacyNoteTypeForTag(result.tagId) : void 0,
          createdAt: now,
          collapsed: false,
          author: this.pluginSettings.defaultAuthor,
          updatedAt: now,
          replies: [],
          resolved: false
        };
        try {
          await this.store.addEpubComment(this.file, annotation);
          this.renderAnnotationOnRendition(annotation);
          if (this.file) this.refreshAnnotations(this.file);
          this.offerAnnotationUndo(this.file, annotation.id, "\u6279\u6CE8");
        } catch (error) {
          console.error("yh-inklight: EPUB comment creation failed", error);
          new import_obsidian20.Notice("\u6807\u6CE8\u521B\u5EFA\u5931\u8D25");
        }
      }
    ).open();
  }
  /**
   * 将单个标注渲染到 foliate 的高亮层。
   * 根据 EpubHighlightStyle 选择填充/下划线/波浪线样式。
   *
   * @param annotation - 高亮或评论标注
   */
  renderAnnotationOnRendition(annotation) {
    if (!this.foliateView) {
      return;
    }
    const meta = {
      value: annotation.anchor.cfiRange,
      id: annotation.id,
      color: annotation.color,
      style: annotation.style
    };
    this.renderedAnnotationMeta.set(annotation.id, meta);
    void this.foliateView.addAnnotation(meta);
  }
  /**
   * 恢复已保存的所有标注到 foliate 高亮层。
   * 在 book 加载完成后调用。
   */
  restoreAnnotations() {
    if (!this.file || !this.foliateView) {
      return;
    }
    const document2 = this.store.getCachedDocument(this.file.path);
    if (!document2) {
      return;
    }
    for (const highlight of document2.epubHighlights) {
      this.renderAnnotationOnRendition(highlight);
    }
    for (const comment of document2.epubComments) {
      this.renderAnnotationOnRendition(comment);
    }
  }
  /**
   * 删除指定标注并从 foliate 高亮层移除。
   *
   * @param annotationId - 要删除的标注 ID
   */
  async deleteAnnotation(annotationId) {
    if (!this.file) {
      return;
    }
    try {
      const document2 = this.store.getCachedDocument(this.file.path);
      const annotation = document2 ? [...document2.epubHighlights, ...document2.epubComments].find((item) => item.id === annotationId) : null;
      await this.store.removeAnnotation(this.file, annotationId);
      if (annotation) {
        this.removeFoliateAnnotation(annotation);
      }
      this.refreshRenditionAnnotations();
      if (this.file) this.refreshAnnotations(this.file);
      new import_obsidian20.Notice("\u6807\u6CE8\u5DF2\u5220\u9664");
    } catch (error) {
      console.error("yh-inklight: EPUB annotation deletion failed", error);
      new import_obsidian20.Notice("\u6807\u6CE8\u5220\u9664\u5931\u8D25");
    }
  }
  /**
   * 清除 foliate 上所有标注高亮，然后重新渲染已保存的标注。
   * 用于标注增删后的全量刷新。
   */
  refreshRenditionAnnotations() {
    if (!this.foliateView || !this.file) {
      return;
    }
    for (const meta of this.renderedAnnotationMeta.values()) {
      try {
        this.foliateView.deleteAnnotation(meta);
      } catch {
      }
    }
    this.renderedAnnotationMeta.clear();
    this.restoreAnnotations();
  }
  // ================================================================
  // 位置事件 & 进度
  // ================================================================
  /**
   * 处理 foliate relocate 事件。
   * 更新当前章节、百分比、进度条显示，并触发进度保存。
   *
   * @param detail - foliate relocate event detail
   */
  handleRelocated(detail) {
    const cfi = normalizeCfi(detail?.cfi);
    const percent = normalizePercent(detail?.fraction ?? this.currentPercent);
    const spineIndex = detail.section?.current ?? detail.index ?? this.currentSectionIndex;
    const href = detail.tocItem?.href ?? "";
    const changed = this.currentHref !== href || this.currentSectionIndex !== spineIndex;
    this.currentCfi = cfi || this.currentCfi;
    this.currentSectionIndex = Number.isFinite(spineIndex) ? spineIndex : 0;
    this.currentHref = href;
    if (changed) this.markChapter();
    this.currentChapter = detail?.tocItem?.label ?? resolveChapterLabel(this.tocEntries, this.currentSectionIndex);
    this.currentPercent = percent;
    this.updateProgressBar(percent);
    this.debouncedSaveProgress(this.currentCfi, percent);
  }
  /**
   * 更新底部进度条的填充和文本。
   *
   * @param percent - 当前进度百分比（0-1）
   */
  updateProgressBar(percent) {
    const width = Math.round(percent * 100) + "%";
    const remaining = this.formatRemainingTime();
    const text2 = remaining ? width + "  \xB7  " + remaining : width;
    if (this.progressFill.style.width !== width) this.progressFill.style.width = width;
    if (this.progressText.textContent !== text2) this.progressText.setText(text2);
  }
  /**
   * 格式化剩余阅读时间文本。
   * 基于已用阅读时间和当前百分比进行估算。
   *
   * @returns 剩余时间字符串，如 "剩余约 23 分钟"；若数据不足则返回空字符串
   */
  formatRemainingTime() {
    if (this.currentPercent <= 0.01 || this.readingTimeSeconds < 60) {
      return "";
    }
    const remainingFraction = 1 - this.currentPercent;
    if (remainingFraction <= 0) {
      return "\u5DF2\u8BFB\u5B8C";
    }
    const estimatedRemainingSeconds = this.readingTimeSeconds / this.currentPercent * remainingFraction;
    const estimatedRemainingMinutes = Math.round(estimatedRemainingSeconds / 60);
    if (estimatedRemainingMinutes < 1) {
      return "\u5269\u4F59\u4E0D\u5230 1 \u5206\u949F";
    }
    return `\u5269\u4F59\u7EA6 ${estimatedRemainingMinutes} \u5206\u949F`;
  }
  /**
   * 防抖保存阅读进度。
   * 避免高频 relocated 事件导致过多的磁盘写入。
   *
   * @param cfi - 当前位置的 CFI 字符串
   * @param percent - 当前进度百分比
   */
  debouncedSaveProgress(cfi, percent) {
    if (this.progressSaveTimer !== null) {
      window.clearTimeout(this.progressSaveTimer);
    }
    const session = this.bookSession;
    this.progressSaveTimer = window.setTimeout(() => {
      if (this.bookSession !== session || !this.clock.active) return;
      this.progressSaveTimer = null;
      void this.saveCurrentProgress(cfi, percent);
    }, PROGRESS_SAVE_DEBOUNCE_MS);
  }
  /**
   * 立即保存当前阅读进度到 sidecar。
   *
   * @param cfiOverride - 可选的 CFI 覆盖值
   * @param percentOverride - 可选的百分比覆盖值
   */
  async saveCurrentProgress(cfiOverride, percentOverride) {
    const file = this.progressFile;
    if (!file) return;
    const session = this.bookSession;
    const cfi = cfiOverride ?? this.currentCfi;
    const percent = percentOverride ?? this.currentPercent;
    if (!cfi && percent <= 0) {
      return;
    }
    const progress = {
      cfi,
      chapter: this.currentChapter,
      percent,
      lastRead: (/* @__PURE__ */ new Date()).toISOString(),
      readingTimeSeconds: this.readingTimeSeconds,
      estimatedRemainingMinutes: this.estimateRemainingMinutes()
    };
    const fingerprint = JSON.stringify([cfi, percent, progress.chapter, progress.readingTimeSeconds]);
    if (fingerprint === this.lastSaved) return;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await this.store.saveEpubProgress(file, progress);
        if (session === this.bookSession) this.lastSaved = fingerprint;
        return;
      } catch (error) {
        if (attempt || this.progressFile !== file || this.bookSession !== session) {
          console.error("yh-inklight: EPUB progress save failed", error);
          return;
        }
      }
    }
  }
  /**
   * 估算剩余阅读分钟数。
   *
   * @returns 估算剩余分钟数；若数据不足则返回 undefined
   */
  estimateRemainingMinutes() {
    if (this.currentPercent <= 0.01 || this.readingTimeSeconds < 60) {
      return void 0;
    }
    const remainingFraction = 1 - this.currentPercent;
    if (remainingFraction <= 0) {
      return 0;
    }
    const estimatedRemainingSeconds = this.readingTimeSeconds / this.currentPercent * remainingFraction;
    return Math.round(estimatedRemainingSeconds / 60);
  }
  /**
   * 从 sidecar 恢复上次阅读进度并跳转。
   */
  async restoreProgress() {
    if (!this.file || !this.foliateView) {
      return;
    }
    const view = this.foliateView;
    const session = this.bookSession;
    const progress = (await this.store.getDocument(this.file)).epubProgress;
    if (session !== this.bookSession) return;
    this.clock.reset(progress?.readingTimeSeconds ?? 0);
    const cfi = normalizeCfi(progress?.cfi ?? "");
    if (cfi) {
      try {
        await view.goTo(cfi);
        if (session !== this.bookSession) return;
        this.currentCfi = cfi;
      } catch {
        if (session !== this.bookSession) return;
        await showFoliateStart(view);
      }
    } else {
      await showFoliateStart(view);
    }
    if (session !== this.bookSession) return;
    if (progress) this.currentPercent = normalizePercent(progress.percent);
    this.updateProgressBar(this.currentPercent);
    this.restoreAnnotations();
  }
  // ================================================================
  // 渲染事件
  // ================================================================
  /**
   * 处理 foliate section 加载后的渲染刷新。
   * 刷新标注渲染（确保标注在章节切换后仍然可见）。
   */
  handleRendered() {
    this.restoreAnnotations();
  }
  // ================================================================
  // 键盘 & 滚轮导航
  // ================================================================
  /**
   * 处理鼠标滚轮事件。
   * 在分页模式下通过滚轮翻页，带防抖保护。
   *
   * @param event - 滚轮事件
   */
  handleWheel(event) {
    if (this.currentFlowMode !== "paginated") {
      return;
    }
    event.preventDefault();
    if (this.wheelDebounceTimer !== null) {
      return;
    }
    this.wheelDebounceTimer = window.setTimeout(() => {
      this.wheelDebounceTimer = null;
    }, WHEEL_DEBOUNCE_MS);
    if (event.deltaY > 0) {
      this.nextPage();
    } else if (event.deltaY < 0) {
      this.prevPage();
    }
  }
  /**
   * 翻到下一页。
   */
  nextPage() {
    this.cancelRestore();
    if (!this.foliateView) {
      return;
    }
    const action = this.foliateView.next ?? this.foliateView.goRight;
    void action?.call(this.foliateView);
  }
  /**
   * 翻到上一页。
   */
  prevPage() {
    this.cancelRestore();
    if (!this.foliateView) {
      return;
    }
    const action = this.foliateView.prev ?? this.foliateView.goLeft;
    void action?.call(this.foliateView);
  }
  // ================================================================
  // 导航
  // ================================================================
  canJumpBack() {
    return this.jumps.length > 0 && !this.navigating;
  }
  jumpBack() {
    if (this.canJumpBack()) void this.jump(this.jumps[this.jumps.length - 1], false, true);
  }
  async jump(target, close = false, back = false) {
    const view = this.foliateView;
    if (!view || this.navigating || !target) return;
    this.cancelRestore();
    const from = this.currentCfi;
    this.navigating = true;
    try {
      const result = await view.goTo(target);
      if (this.foliateView !== view) return;
      if (!result) throw new Error("Unresolved destination");
      if (back) this.jumps.pop();
      else if (from !== target && from !== this.currentCfi) rememberJump(this.jumps, from);
      if (close) this.closeSidebarOnCoarsePointer();
    } catch {
      if (this.foliateView === view) new import_obsidian20.Notice("\u65E0\u6CD5\u5B9A\u4F4D\u5230\u8BE5\u4F4D\u7F6E\u3002");
    } finally {
      if (this.foliateView === view) {
        this.navigating = false;
        if (this.backButton) this.backButton.hidden = !this.canJumpBack();
      }
    }
  }
  /**
   * 导航到指定标注的位置。
   *
   * @param annotationId - 标注 ID
   */
  navigateToAnnotation(annotationId) {
    if (!this.file || !this.foliateView) {
      return;
    }
    const document2 = this.store.getCachedDocument(this.file.path);
    if (!document2) {
      return;
    }
    const allAnnotations = [...document2.epubHighlights, ...document2.epubComments];
    const annotation = allAnnotations.find((item) => item.id === annotationId);
    if (!annotation?.anchor.cfiRange) {
      return;
    }
    void this.jump(annotation.anchor.cfiRange);
  }
  // ================================================================
  // 字号 & 主题
  // ================================================================
  /**
   * 快速切换翻页模式；完整排版设置在阅读设置面板中维护。
   */
  toggleFlowMode() {
    const nextMode = this.currentFlowMode === "paginated" ? "scrolled" : "paginated";
    this.updateReadingProfile({ ...this.readingProfile, flow: nextMode });
  }
  // ================================================================
  // 阅读时间追踪
  // ================================================================
  /**
   * 启动阅读时间追踪。
   * 注册 visibilitychange/blur/focus 事件监听，启动定期 flush 定时器。
   */
  startReadingTimeTracker() {
    const doc = this.containerEl.ownerDocument;
    const win = doc.defaultView ?? window;
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => {
      this.updateActivity();
      if (this.annotationsDirty && this.app.workspace.activeLeaf === this.leaf) this.refreshExternalAnnotations();
    }));
    this.registerDomEvent(doc, "visibilitychange", () => this.updateActivity());
    this.registerDomEvent(win, "blur", () => this.updateActivity(false));
    this.registerDomEvent(win, "focus", () => this.updateActivity());
    this.readingTimeFlushTimer = window.setInterval(() => {
      this.updateActivity();
      if (this.clock.active) void this.saveCurrentProgress();
    }, READING_TIME_FLUSH_INTERVAL_MS);
  }
  updateActivity(focused = this.containerEl.ownerDocument.hasFocus()) {
    const active = !!this.progressFile && this.app.workspace.activeLeaf === this.leaf && !this.containerEl.ownerDocument.hidden && focused;
    if (this.clock.setActive(active)) void this.saveCurrentProgress();
  }
  async finishBook() {
    if (this.progressSaveTimer !== null) window.clearTimeout(this.progressSaveTimer);
    this.progressSaveTimer = null;
    this.clock.setActive(false);
    if (this.progressFile) await this.saveCurrentProgress();
    this.progressFile = null;
    this.lastSaved = "";
  }
  stopReadingTimeTracker() {
    if (this.readingTimeFlushTimer !== null) window.clearInterval(this.readingTimeFlushTimer);
    this.readingTimeFlushTimer = null;
  }
  // ================================================================
  // 外部跳转（供共用 AnnotationSidebarView 的 jumpTo 调用）
  // ================================================================
  /**
   * 导航到指定 CFI 位置。
   * 供共用 AnnotationSidebarView 的「跳转」按钮调用，
   * 实现从总览面板跳回 EPUB 正文对应位置。
   *
   * @param cfiRange - CFI 范围字符串
   */
  navigateToCfi(cfiRange) {
    void this.jump(cfiRange);
  }
  /**
   * 外部标注变更后刷新本视图。
   * 供共用 AnnotationSidebarView 删除/编辑 EPUB 标注后调用，
   * 重新从 sidecar 读取标注并重绘 foliate 高亮层，保留当前目录和搜索状态。
   */
  refreshExternalAnnotations() {
    if (!this.containerEl.getClientRects().length && this.app.workspace.activeLeaf !== this.leaf) {
      this.annotationsDirty = true;
      return;
    }
    this.annotationsDirty = false;
    if (!this.file || !this.foliateView) {
      return;
    }
    this.refreshRenditionAnnotations();
  }
  /** 设置页保存 EPUB 排版后，同步已打开的阅读视图。 */
  refreshExternalSettings() {
    if (this.profileSaveTimer !== null) return;
    const next = this.getReadingProfile();
    if (JSON.stringify(next) === JSON.stringify(this.readingProfile)) {
      return;
    }
    this.updateReadingProfile(next, false);
  }
  // ================================================================
  // 脚注预览 & 段落模式（Phase 4-B P3，均未实现）
  // ================================================================
  // ================================================================
  // 资源清理
  // ================================================================
  /**
   * 销毁 foliate-view 实例，释放资源。
   */
  destroyRendition() {
    this.annotationsDirty = false;
    this.resizeObserver?.disconnect();
    this.currentCfi = this.currentHref = this.currentChapter = "";
    this.currentSectionIndex = this.currentPercent = 0;
    this.clock.reset();
    if (this.progressFill) this.updateProgressBar(0);
    this.currentLoadedDoc = null;
    this.jumps.length = 0;
    this.navigating = false;
    this.reviewCache.clear();
    this.outline = [];
    this.tocEntries = [];
    this.chapterButtons = [];
    this.activeChapter = void 0;
    this.previews.dispose();
    this.cancelRestore();
    if (this.progressSaveTimer !== null) {
      window.clearTimeout(this.progressSaveTimer);
      this.progressSaveTimer = null;
    }
    if (this.wheelDebounceTimer !== null) {
      window.clearTimeout(this.wheelDebounceTimer);
      this.wheelDebounceTimer = null;
    }
    if (this.profileSaveTimer !== null) {
      window.clearTimeout(this.profileSaveTimer);
      this.profileSaveTimer = null;
    }
    this.searchController?.dispose();
    this.searchController = null;
    this.selectionController.dispose();
    this.navigationController.disposeDocuments();
    this.layoutController = null;
    if (this.foliateView) {
      try {
        this.foliateView.removeEventListener("link", this.handleLink);
        this.foliateView.removeEventListener("load", this.handleFoliateLoad);
        this.foliateView.removeEventListener("relocate", this.handleFoliateRelocate);
        this.foliateView.removeEventListener("draw-annotation", this.handleFoliateDrawAnnotation);
        this.foliateView.close?.();
      } catch {
      }
      this.foliateView = null;
    }
    this.renderedAnnotationMeta.clear();
    if (this.readerContainerEl) {
      this.readerContainerEl.empty();
    }
  }
  createAnnotationOverlay(rects, color, style2) {
    const svgNS = "http://www.w3.org/2000/svg";
    const group = activeDocument.createElementNS(svgNS, "g");
    const rgba = EPUB_COLOR_MAP[color];
    for (const rect of rects) {
      const x3 = Number(rect.left) || 0;
      const y3 = Number(rect.top) || 0;
      const width = Number(rect.width) || 0;
      const height = Number(rect.height) || 0;
      if (width <= 0 || height <= 0) {
        continue;
      }
      if (style2 === "fill") {
        const highlight = activeDocument.createElementNS(svgNS, "rect");
        highlight.setAttribute("x", String(x3));
        highlight.setAttribute("y", String(y3));
        highlight.setAttribute("width", String(width));
        highlight.setAttribute("height", String(height));
        highlight.setAttribute("rx", "2");
        highlight.setAttribute("fill", rgba);
        highlight.setAttribute("part", "yh-epub-annotation-fill");
        group.appendChild(highlight);
        continue;
      }
      const line = activeDocument.createElementNS(svgNS, "line");
      line.setAttribute("x1", String(x3));
      line.setAttribute("x2", String(x3 + width));
      line.setAttribute("y1", String(y3 + height - 2));
      line.setAttribute("y2", String(y3 + height - 2));
      line.setAttribute("stroke", rgba);
      line.setAttribute("stroke-width", style2 === "wavy" ? "1.5" : "2");
      line.setAttribute("stroke-linecap", "round");
      if (style2 === "wavy") {
        line.setAttribute("stroke-dasharray", "2 2");
      }
      line.setAttribute("part", "yh-epub-annotation-line");
      group.appendChild(line);
    }
    return group;
  }
  removeFoliateAnnotation(annotation) {
    if (!this.foliateView) {
      return;
    }
    const meta = this.renderedAnnotationMeta.get(annotation.id) ?? {
      value: annotation.anchor.cfiRange,
      id: annotation.id,
      color: annotation.color,
      style: annotation.style
    };
    try {
      this.foliateView.deleteAnnotation(meta);
    } catch {
    }
    this.renderedAnnotationMeta.delete(annotation.id);
  }
  applyFoliateAppearance() {
    if (!this.foliateView || !this.layoutController) {
      return;
    }
    const colors = this.themeManager.resolveThemeColors(this.currentTheme);
    this.layoutController.applyAppearance(
      colors,
      this.currentFontSize,
      this.currentLineHeight,
      this.currentFontFamily,
      this.currentCustomFontEnabled,
      this.currentCustomFontFamily,
      this.currentTextAlign,
      this.currentEinkMode,
      this.readerContainerEl
    );
  }
  applyFoliateLayout() {
    this.layoutController?.apply();
  }
  findIframeForDocument(doc) {
    const frameElement = doc.defaultView?.frameElement;
    if (frameElement instanceof HTMLIFrameElement) {
      return frameElement;
    }
    const contentFrame = this.foliateView?.renderer?.getContents?.().find((content) => content.doc === doc)?.doc?.defaultView?.frameElement;
    if (contentFrame instanceof HTMLIFrameElement) {
      return contentFrame;
    }
    const visit = (root) => {
      const iframes = Array.from(root.querySelectorAll("iframe"));
      for (const iframe of iframes) {
        try {
          if (iframe.contentDocument === doc) {
            return iframe;
          }
        } catch {
        }
      }
      const elements = Array.from(root.querySelectorAll("*"));
      for (const element of elements) {
        const shadowRoot = element.shadowRoot;
        if (!shadowRoot) {
          continue;
        }
        const found = visit(shadowRoot);
        if (found) {
          return found;
        }
      }
      return null;
    };
    return visit(this.readerContainerEl);
  }
  /**
   * 穿透 shadow DOM 收集所有 foliate iframe 的 contentDocument，供全文搜索使用。
   * currentLoadedDoc 可能因翻页被 foliate 清空，这里实时遍历最可靠。
   */
  collectFoliateDocs() {
    const docs = [];
    const seen = /* @__PURE__ */ new Set();
    const visit = (root) => {
      const iframes = Array.from(root.querySelectorAll("iframe"));
      for (const iframe of iframes) {
        try {
          const d2 = iframe.contentDocument;
          if (d2 && d2.body && !seen.has(d2)) {
            seen.add(d2);
            docs.push(d2);
          }
        } catch {
        }
      }
      const elements = Array.from(root.querySelectorAll("*"));
      for (const element of elements) {
        const shadowRoot = element.shadowRoot;
        if (shadowRoot) {
          visit(shadowRoot);
        }
      }
    };
    visit(this.readerContainerEl);
    if (this.currentLoadedDoc?.body && !seen.has(this.currentLoadedDoc)) {
      docs.push(this.currentLoadedDoc);
    }
    return docs;
  }
};

// src/epub/EpubBookshelfView.ts
var import_obsidian21 = require("obsidian");

// src/epub/readingLibrary.ts
function normalizeLibraryViewMode(value) {
  return value === "grid" ? "grid" : "list";
}
var DEFAULT_READING_LIBRARY_QUERY = {
  search: "",
  status: "all",
  format: "all",
  parentPath: null,
  sort: "recent"
};
function queryReadingLibrary(items, query) {
  const search2 = query.search.trim().toLocaleLowerCase();
  const filtered = items.filter((item) => (!search2 || item.basename.toLocaleLowerCase().includes(search2) || item.path.toLocaleLowerCase().includes(search2)) && (query.status === "all" || query.status === "recent" || item.status === query.status) && (query.format === "all" || item.extension.toLowerCase() === query.format) && (query.parentPath === null || item.parentPath === query.parentPath) && (query.status !== "recent" || !!item.lastRead));
  if (query.status === "recent") {
    return filtered.sort((a3, b3) => compareLastRead(b3, a3) || a3.path.localeCompare(b3.path)).slice(0, 20);
  }
  return filtered.sort((a3, b3) => {
    if (query.sort === "title") {
      return a3.basename.localeCompare(b3.basename) || a3.path.localeCompare(b3.path);
    }
    if (query.sort === "progress") {
      return compareNullableDescending(a3.progress, b3.progress) || a3.path.localeCompare(b3.path);
    }
    return compareLastRead(b3, a3) || a3.path.localeCompare(b3.path);
  });
}
function compareLastRead(a3, b3) {
  return (a3.lastRead ?? "").localeCompare(b3.lastRead ?? "");
}
function compareNullableDescending(a3, b3) {
  if (a3 === null) return b3 === null ? 0 : 1;
  if (b3 === null) return -1;
  return b3 - a3;
}
function createReadingLibraryItem(file, epubProgress, pdfProgress, pdfProgressTracking) {
  const kind = file.extension.toLowerCase() === "pdf" ? "pdf" : "ebook";
  const tracked = kind === "ebook" || pdfProgressTracking;
  const saved = kind === "pdf" ? pdfProgress : epubProgress;
  const rawProgress = saved?.percent;
  const progress = tracked && typeof rawProgress === "number" && Number.isFinite(rawProgress) ? Math.max(0, Math.min(1, rawProgress)) : null;
  const status = !tracked ? "untracked" : progress === null || progress === 0 ? "unstarted" : progress >= 0.99 ? "finished" : "reading";
  return {
    ...file,
    kind,
    progress,
    status,
    lastRead: tracked && saved?.lastRead ? saved.lastRead : null,
    readingTimeSeconds: kind === "ebook" && epubProgress && Number.isFinite(epubProgress.readingTimeSeconds) ? Math.max(0, epubProgress.readingTimeSeconds) : null,
    estimatedRemainingMinutes: kind === "ebook" && epubProgress?.estimatedRemainingMinutes != null && Number.isFinite(epubProgress.estimatedRemainingMinutes) ? Math.max(0, epubProgress.estimatedRemainingMinutes) : null
  };
}

// src/epub/EpubBookshelfView.ts
var EPUB_BOOKSHELF_VIEW_TYPE = "inklight-epub-bookshelf";
var ReadingLibraryView = class extends import_obsidian21.ItemView {
  constructor(leaf, store, openBook, openPdf, getReadingProfile, isPdfProgressTrackingEnabled, coverCache, viewModeStorageKey) {
    super(leaf);
    this.store = store;
    this.openBook = openBook;
    this.openPdf = openPdf;
    this.getReadingProfile = getReadingProfile;
    this.isPdfProgressTrackingEnabled = isPdfProgressTrackingEnabled;
    this.coverCache = coverCache;
    this.viewModeStorageKey = viewModeStorageKey;
    this.renderTimer = null;
    this.generation = 0;
    this.pending = /* @__PURE__ */ new Set();
    this.updateTimer = null;
    this.closed = false;
    this.entries = [];
    this.query = { ...DEFAULT_READING_LIBRARY_QUERY };
    this.viewMode = "list";
    this.coverGeneration = 0;
    this.objectUrls = /* @__PURE__ */ new Set();
    this.coverMemory = /* @__PURE__ */ new Map();
    this.coverChecked = /* @__PURE__ */ new Map();
  }
  getViewType() {
    return EPUB_BOOKSHELF_VIEW_TYPE;
  }
  getDisplayText() {
    return "\u9605\u8BFB\u8D44\u6599\u5E93";
  }
  getIcon() {
    return "library";
  }
  async onOpen() {
    this.closed = false;
    this.viewMode = this.readViewMode();
    this.buildShell();
    const relevant = (ext) => ext === "pdf" || SUPPORTED_BOOK_EXTENSIONS.includes(ext);
    const filesChanged = (file) => {
      if (!(file instanceof import_obsidian21.TFile) || relevant(file.extension.toLowerCase())) this.refresh();
    };
    this.registerEvent(this.app.vault.on("create", filesChanged));
    this.registerEvent(this.app.vault.on("delete", filesChanged));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      if (relevant(oldPath.split(".").pop()?.toLowerCase() ?? "")) this.refresh();
      else filesChanged(file);
    }));
    this.registerEvent(this.app.vault.on("modify", filesChanged));
    this.unsubscribe = this.store.onSummaryChange((file) => {
      if (file.extension === "md") return;
      this.pending.add(file);
      if (this.updateTimer !== null) return;
      this.updateTimer = window.setTimeout(() => {
        this.updateTimer = null;
        const files = [...this.pending];
        this.pending.clear();
        void this.updateEntries(files);
      }, 250);
    });
    this.register(this.unsubscribe);
    await this.render();
  }
  async onClose() {
    this.closed = true;
    this.unsubscribe?.();
    this.unsubscribe = void 0;
    this.entries = [];
    this.generation++;
    this.pending.clear();
    if (this.updateTimer !== null) window.clearTimeout(this.updateTimer);
    this.updateTimer = null;
    this.observer?.disconnect();
    this.thumbnails?.disconnect();
    window.clearTimeout(this.searchTimer);
    this.coverGeneration++;
    this.releaseObjectUrls();
    this.coverMemory.clear();
    this.coverChecked.clear();
    if (this.renderTimer !== null) window.clearTimeout(this.renderTimer);
    this.renderTimer = null;
    this.contentEl.empty();
  }
  refresh(delay = 150) {
    if (this.closed) return;
    if (this.renderTimer !== null && delay > 150) return;
    if (this.renderTimer !== null) window.clearTimeout(this.renderTimer);
    this.renderTimer = window.setTimeout(() => {
      this.renderTimer = null;
      void this.render();
    }, delay);
  }
  coverUpdated(path) {
    this.coverMemory.delete(path);
    this.coverChecked.delete(path);
    this.refresh();
  }
  async updateEntries(files) {
    const generation = this.generation;
    let changed = false;
    for (const file of files) {
      const entry = this.entries.find((row) => row.file === file);
      if (!entry) continue;
      const item = await this.item(file);
      if (generation !== this.generation) return;
      if (JSON.stringify(item) !== JSON.stringify(entry.item)) {
        entry.item = item;
        changed = true;
      }
    }
    if (changed) this.renderResults();
  }
  async item(file) {
    const summary = await this.store.getReadingSummary(file).catch((error) => {
      console.warn("yh-inklight: cannot read progress", error);
      return void 0;
    });
    return createReadingLibraryItem({
      path: file.path,
      basename: file.basename,
      extension: file.extension,
      parentPath: file.parent?.path ?? ""
    }, summary?.epubProgress, summary?.pdfProgress, this.isPdfProgressTrackingEnabled());
  }
  async render() {
    const generation = ++this.generation;
    const files = this.app.vault.getFiles().filter((file) => file.extension.toLowerCase() === "pdf" || SUPPORTED_BOOK_EXTENSIONS.includes(file.extension.toLowerCase())).sort((a3, b3) => a3.path.localeCompare(b3.path));
    const items = [];
    for (let i3 = 0; i3 < files.length; i3 += 32) {
      const batch = files.slice(i3, i3 + 32);
      items.push(...await Promise.all(batch.map(async (file) => ({ file, item: await this.item(file) }))));
      if (generation !== this.generation) return;
    }
    if (generation !== this.generation) return;
    this.entries = items;
    this.contentEl.toggleClass("yh-epub-eink", this.getReadingProfile().einkMode === true);
    this.updateOptions();
    this.renderResults();
  }
  buildShell() {
    const container = this.contentEl;
    container.empty();
    container.addClass("yh-epub-bookshelf-view");
    const top = container.createDiv({ cls: "bookshelf-top" });
    const heading = top.createEl("h4", { cls: "bookshelf-heading", text: "\u9605\u8BFB\u8D44\u6599\u5E93" });
    this.countEl = heading.createSpan({ cls: "bookshelf-count" });
    const controls = container.createDiv({ cls: "bookshelf-controls" });
    const search2 = controls.createEl("input", {
      cls: "bookshelf-search",
      attr: { type: "search", placeholder: "\u641C\u7D22\u540D\u79F0\u6216\u8DEF\u5F84", "aria-label": "\u641C\u7D22\u8D44\u6599\u5E93" }
    });
    search2.addEventListener("input", () => {
      this.query.search = search2.value;
      window.clearTimeout(this.searchTimer);
      this.searchTimer = window.setTimeout(() => this.renderResults(), 180);
    });
    const filters = controls.createDiv({ cls: "bookshelf-filters" });
    this.createSelect(filters, "\u9605\u8BFB\u72B6\u6001", [
      ["all", "\u5168\u90E8"],
      ["recent", "\u6700\u8FD1"],
      ["unstarted", "\u672A\u5F00\u59CB"],
      ["reading", "\u5728\u8BFB"],
      ["finished", "\u5DF2\u8BFB"],
      ["untracked", "\u672A\u8BB0\u5F55"]
    ], (value) => {
      this.query.status = value;
      this.renderResults();
    });
    const advanced = controls.createDiv({ cls: "bookshelf-advanced" });
    advanced.hidden = true;
    this.formatSelect = this.createSelect(
      advanced,
      "\u683C\u5F0F",
      [["all", "\u5168\u90E8\u683C\u5F0F"]],
      (value) => {
        this.query.format = value;
        this.renderResults();
      }
    );
    this.parentSelect = this.createSelect(
      advanced,
      "\u7236\u76EE\u5F55",
      [["", "\u5168\u90E8\u76EE\u5F55"]],
      (value) => {
        this.query.parentPath = value === "" ? null : decodeURIComponent(value.slice(2));
        this.renderResults();
      }
    );
    this.createSelect(
      filters,
      "\u6392\u5E8F",
      [["recent", "\u6700\u8FD1\u9605\u8BFB"], ["title", "\u6807\u9898"], ["progress", "\u8FDB\u5EA6"]],
      (value) => {
        this.query.sort = value;
        this.renderResults();
      }
    );
    const toggle = filters.createEl("button", { cls: "bookshelf-refine", attr: { "aria-label": "\u683C\u5F0F\u4E0E\u76EE\u5F55", title: "\u683C\u5F0F\u4E0E\u76EE\u5F55", "aria-expanded": "false" } });
    (0, import_obsidian21.setIcon)(toggle, "list-filter");
    toggle.onclick = () => {
      advanced.hidden = !advanced.hidden;
      toggle.setAttribute("aria-expanded", String(!advanced.hidden));
    };
    const viewSwitch = top.createDiv({ cls: "bookshelf-view-switch", attr: { role: "group", "aria-label": "\u8D44\u6599\u5E93\u89C6\u56FE" } });
    this.listButton = this.createViewButton(viewSwitch, "list", "\u5217\u8868\u89C6\u56FE", "list");
    this.gridButton = this.createViewButton(viewSwitch, "grid", "\u5C01\u9762\u7F51\u683C", "layout-grid");
    this.updateViewButtons();
    this.resultsEl = container.createDiv({ cls: "bookshelf-results" });
  }
  createViewButton(parent, mode, label, icon) {
    const button = parent.createEl("button", { cls: "bookshelf-view-button", attr: { type: "button", title: label, "aria-label": label } });
    (0, import_obsidian21.setIcon)(button, icon);
    button.addEventListener("click", () => {
      if (this.viewMode === mode) return;
      this.viewMode = mode;
      try {
        window.localStorage.setItem(this.viewModeStorageKey, mode);
      } catch (error) {
        console.warn("yh-inklight: cannot save local library view", error);
      }
      this.updateViewButtons();
      this.renderResults();
    });
    return button;
  }
  readViewMode() {
    try {
      return normalizeLibraryViewMode(window.localStorage.getItem(this.viewModeStorageKey));
    } catch {
      return "list";
    }
  }
  updateViewButtons() {
    this.listButton.setAttribute("aria-pressed", String(this.viewMode === "list"));
    this.gridButton.setAttribute("aria-pressed", String(this.viewMode === "grid"));
  }
  createSelect(parent, label, options, onChange) {
    const select = parent.createEl("select", { cls: "bookshelf-select", attr: { "aria-label": label, title: label } });
    for (const [value, text2] of options) select.createEl("option", { value, text: text2 });
    select.addEventListener("change", () => onChange(select.value));
    return select;
  }
  updateOptions() {
    const formats = [...new Set(this.entries.map(({ item }) => item.extension.toLowerCase()))].sort();
    const parents = [...new Set(this.entries.map(({ item }) => item.parentPath))].sort((a3, b3) => a3.localeCompare(b3));
    this.formatSelect.replaceChildren();
    this.formatSelect.createEl("option", { value: "all", text: "\u5168\u90E8\u683C\u5F0F" });
    for (const format of formats) this.formatSelect.createEl("option", { value: format, text: format.toUpperCase() });
    if (this.query.format !== "all" && !formats.includes(this.query.format)) this.query.format = "all";
    this.formatSelect.value = this.query.format;
    this.parentSelect.replaceChildren();
    this.parentSelect.createEl("option", { value: "", text: "\u5168\u90E8\u76EE\u5F55" });
    for (const path of parents) this.parentSelect.createEl("option", { value: `p:${encodeURIComponent(path)}`, text: path || "/" });
    if (this.query.parentPath !== null && !parents.includes(this.query.parentPath)) this.query.parentPath = null;
    this.parentSelect.value = this.query.parentPath === null ? "" : `p:${encodeURIComponent(this.query.parentPath)}`;
  }
  renderResults() {
    window.clearTimeout(this.searchTimer);
    this.observer?.disconnect();
    this.thumbnails?.disconnect();
    const coverGeneration = ++this.coverGeneration;
    this.releaseObjectUrls();
    const selected = queryReadingLibrary(this.entries.map(({ item }) => item), this.query);
    const files = new Map(this.entries.map(({ file }) => [file.path, file]));
    this.countEl.textContent = `${selected.length} / ${this.entries.length}`;
    this.resultsEl.empty();
    if (selected.length === 0) {
      this.resultsEl.createEl("p", {
        cls: "bookshelf-empty",
        text: this.entries.length === 0 ? "Vault \u4E2D\u6CA1\u6709\u627E\u5230\u7535\u5B50\u4E66\u6216 PDF \u6587\u4EF6\u3002" : "\u6CA1\u6709\u7B26\u5408\u6761\u4EF6\u7684\u6587\u4EF6\u3002"
      });
      return;
    }
    const list = this.resultsEl.createDiv({ cls: "bookshelf-list" });
    list.toggleClass("bookshelf-grid", this.viewMode === "grid");
    const visible = /* @__PURE__ */ new WeakMap();
    if (this.viewMode === "list" && typeof IntersectionObserver !== "undefined") {
      this.thumbnails = new IntersectionObserver((entries, observer) => {
        if (coverGeneration !== this.coverGeneration) return;
        const batch = [];
        for (const { target, isIntersecting } of entries) {
          const slot = visible.get(target);
          if (!isIntersecting || !slot || slot.element.offsetWidth < 38) continue;
          observer.unobserve(target);
          batch.push(slot);
        }
        if (batch.length) void this.loadCovers(batch, coverGeneration).catch(() => void 0);
      });
    }
    let offset2 = 0;
    const more = this.resultsEl.createEl("button", { cls: "bookshelf-more", text: "\u52A0\u8F7D\u66F4\u591A" });
    const append = () => {
      if (coverGeneration !== this.coverGeneration) return;
      const coverSlots = [];
      for (const item of selected.slice(offset2, offset2 + 40)) {
        const file = files.get(item.path);
        if (!file) continue;
        const row = list.createDiv({ cls: "bookshelf-item" });
        if (this.viewMode === "grid") {
          const cover = row.createDiv({ cls: "bookshelf-cover" });
          const initial = cover.createSpan({ cls: "bookshelf-cover-initial" });
          if (item.kind === "pdf") (0, import_obsidian21.setIcon)(initial, "file-text");
          else initial.setText(Array.from(item.basename.trim())[0] ?? "\xB7");
          cover.createSpan({ cls: "bookshelf-cover-format", text: item.extension.toUpperCase() });
          if (item.kind === "ebook") coverSlots.push({ file, element: cover });
        } else {
          const icon = row.createSpan({ cls: "bookshelf-file-icon" });
          (0, import_obsidian21.setIcon)(icon, item.kind === "pdf" ? "file-text" : "book-open");
          if (item.kind === "ebook" && this.thumbnails) {
            visible.set(icon, { file, element: icon });
            this.thumbnails.observe(icon);
          }
        }
        const body = row.createDiv({ cls: "bookshelf-body", attr: { title: item.path } });
        const title = body.createDiv({
          cls: "bookshelf-title",
          text: item.basename,
          attr: { role: "button", tabindex: "0", "aria-label": item.path }
        });
        body.createDiv({ cls: "bookshelf-path", text: `${item.extension.toUpperCase()} \xB7 ${item.parentPath || "/"}` });
        const meta = body.createDiv({ cls: "bookshelf-meta" });
        if (item.status === "untracked") {
          meta.createSpan({ text: "\u672A\u8BB0\u5F55\u8FDB\u5EA6" });
        } else {
          const wrap2 = meta.createDiv({ cls: "bookshelf-progress-wrap" });
          const bar = wrap2.createDiv({ cls: "bookshelf-progress-bar" });
          bar.createDiv().setCssProps({ width: `${Math.round((item.progress ?? 0) * 100)}%` });
          wrap2.createSpan({ cls: "bookshelf-percent", text: `${Math.round((item.progress ?? 0) * 100)}%` });
        }
        if (item.lastRead) meta.createDiv({ cls: "bookshelf-last-read", text: item.lastRead.slice(0, 10), attr: { title: "\u6700\u8FD1\u9605\u8BFB\uFF1A" + item.lastRead } });
        if (item.readingTimeSeconds && item.readingTimeSeconds > 0) {
          meta.createDiv({ cls: "bookshelf-reading-time", text: `\u5DF2\u8BFB ${formatReadingTime(item.readingTimeSeconds)}` });
        }
        const open = () => item.kind === "pdf" ? this.openPdf(file) : this.openBook(file);
        const info = row.createEl("button", { cls: "bookshelf-info", attr: { title: "\u6587\u4EF6\u8BE6\u60C5", "aria-label": "\u6587\u4EF6\u8BE6\u60C5", "aria-expanded": "false" } });
        (0, import_obsidian21.setIcon)(info, "info");
        info.onclick = (event) => {
          event.stopPropagation();
          const expanded = row.classList.toggle("is-expanded");
          info.setAttribute("aria-expanded", String(expanded));
          const path = body.querySelector(".bookshelf-path");
          if (path) path.textContent = expanded ? item.path : item.extension.toUpperCase() + " \xB7 " + (item.parentPath || "/");
          const date = meta.querySelector(".bookshelf-last-read");
          if (date && item.lastRead) date.textContent = expanded ? item.lastRead : item.lastRead.slice(0, 10);
        };
        row.addEventListener("click", open);
        title.addEventListener("keydown", (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          open();
        });
      }
      if (coverSlots.length > 0) void this.loadCovers(coverSlots, coverGeneration).catch(() => void 0);
      offset2 += 40;
      if (offset2 >= selected.length) {
        more.remove();
        this.observer?.disconnect();
      }
    };
    more.onclick = append;
    append();
    if (offset2 < selected.length && typeof IntersectionObserver !== "undefined") {
      this.observer = new IntersectionObserver((entries) => {
        if (entries.some((e3) => e3.isIntersecting)) append();
      }, { rootMargin: "320px" });
      this.observer.observe(more);
    }
  }
  async loadCovers(slots, generation) {
    const pending2 = slots.map(({ file }) => ({ file, mtime: file.stat.mtime })).filter(({ file, mtime }) => {
      const cached = this.coverMemory.get(file.path);
      if (cached && cached.mtime !== mtime) this.coverMemory.delete(file.path);
      return this.coverChecked.get(file.path) !== mtime;
    });
    if (pending2.length > 0) {
      const covers = await this.coverCache.getMany(pending2.map(({ file, mtime }) => ({ path: file.path, mtime })));
      if (generation !== this.coverGeneration) return;
      for (const { file, mtime } of pending2) {
        this.coverChecked.set(file.path, mtime);
        const blob = covers.get(file.path);
        if (blob) this.coverMemory.set(file.path, { mtime, blob });
        while (this.coverChecked.size > 512) this.coverChecked.delete(this.coverChecked.keys().next().value);
      }
    }
    if (generation !== this.coverGeneration) return;
    for (const { file, element } of slots) {
      const cached = this.coverMemory.get(file.path);
      if (!cached || cached.mtime !== file.stat.mtime) continue;
      const blob = cached.blob;
      const url = URL.createObjectURL(blob);
      this.objectUrls.add(url);
      const image = element.createEl("img", { attr: { alt: "" } });
      image.onload = () => {
        if (generation === this.coverGeneration) element.addClass("has-image");
        if (this.objectUrls.delete(url)) URL.revokeObjectURL(url);
      };
      image.onerror = () => {
        element.removeClass("has-image");
        image.remove();
        URL.revokeObjectURL(url);
        this.objectUrls.delete(url);
      };
      image.src = url;
    }
    let bytes = Array.from(this.coverMemory.values()).reduce((sum, entry) => sum + entry.blob.size, 0);
    for (const [path, entry] of this.coverMemory) {
      if (bytes <= 12 * 1024 * 1024 && this.coverMemory.size <= 80) break;
      bytes -= entry.blob.size;
      this.coverMemory.delete(path);
      this.coverChecked.delete(path);
    }
  }
  releaseObjectUrls() {
    for (const url of this.objectUrls) URL.revokeObjectURL(url);
    this.objectUrls.clear();
  }
};
function formatReadingTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total % 3600 / 60);
  const secs = total % 60;
  return `${hours > 0 ? `${hours}\u5C0F\u65F6` : ""}${minutes > 0 || hours > 0 ? `${minutes}\u5206` : ""}${secs}\u79D2`;
}

// src/epub/EpubGotoHandler.ts
var import_obsidian22 = require("obsidian");
var CALLOUT_TYPE = "inklight-epub";
var CFI_COMMENT_RE = /<!--\s*yh-epub-cfi:\s*(epubcfi\([\s\S]*?\))\s*-->/;
var SOURCE_EXTENSIONS = ["epub", "mobi", "azw3", "fb2", "fbz", "cbz", "txt"];
function registerEpubGotoHandler(plugin, openAtCfi, resolveAnn) {
  plugin.registerMarkdownPostProcessor((el, ctx) => {
    if (!isExportedAnnotationPath(ctx.sourcePath)) {
      return;
    }
    el.querySelectorAll("p, pre, code").forEach((node) => {
      const htmlEl = node;
      if (CFI_COMMENT_RE.test(htmlEl.textContent?.trim() ?? "")) {
        htmlEl.addClass("yh-epub-cfi-hidden");
      }
    });
    wireCalloutClickHandlers(el, ctx.sourcePath, openAtCfi, resolveAnn, plugin.app);
    wireBackLinks(el, ctx.sourcePath, openAtCfi, resolveAnn, plugin.app);
  });
}
function isExportedAnnotationPath(sourcePath) {
  const basename = sourcePath.split("/").pop() ?? sourcePath;
  return /-notes(?:-[^.]+)?\.md$/i.test(basename) || basename.endsWith("\u6458\u5F55.md") || basename.endsWith("excerpt.md");
}
function wireBackLinks(el, sourcePath, goto, resolveAnn, app) {
  el.querySelectorAll("a").forEach((node) => {
    const anchor = node;
    const text2 = anchor.textContent?.trim();
    if (text2 !== "Back to source" && text2 !== "\u56DE\u5230\u539F\u6587") {
      return;
    }
    wireGotoAnchor(anchor, sourcePath, goto, resolveAnn, app);
  });
}
function wireCalloutClickHandlers(el, sourcePath, goto, resolveAnn, app) {
  for (const node of el.querySelectorAll(`[data-callout="${CALLOUT_TYPE}"]`)) {
    const container = node.closest(".callout") ?? node;
    if (container.dataset.yhEpubGotoWired === "1") {
      continue;
    }
    const target = findTargetNear(container, sourcePath, app);
    if (!target) {
      continue;
    }
    container.dataset.yhEpubGotoWired = "1";
    container.addClass("yh-epub-goto-callout");
    container.setAttr("title", "Open source annotation");
    container.addEventListener("click", (event) => {
      if (event.target.closest("a")) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      void goto(target.file, target.cfi);
    });
  }
}
function wireGotoAnchor(anchor, sourcePath, goto, resolveAnn, app) {
  if (anchor.dataset.yhEpubGotoWired === "1") {
    return;
  }
  const callout = anchor.closest(".callout");
  const target = callout ? findTargetNear(callout, sourcePath, app) : null;
  anchor.dataset.yhEpubGotoWired = "1";
  anchor.addClass("yh-epub-goto-link");
  anchor.title = "Open source annotation";
  anchor.removeAttribute("href");
  anchor.removeAttribute("data-href");
  anchor.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (target) {
      void goto(target.file, target.cfi);
      return;
    }
    new import_obsidian22.Notice("Unable to resolve source annotation");
  });
}
function findTargetNear(container, exportPath, app) {
  const cfi = findCfiNear(container);
  if (!cfi) {
    return null;
  }
  const sourcePath = findSourcePathNear(container);
  if (sourcePath && app.vault.getAbstractFileByPath(sourcePath)) {
    return { file: sourcePath, cfi };
  }
  const inferredFile = findEpubFileFromExportPath(exportPath, app);
  return inferredFile ? { file: inferredFile, cfi } : null;
}
function findCfiNear(container) {
  const span = container.querySelector("[data-yh-cfi]");
  if (span?.dataset?.yhCfi) {
    return span.dataset.yhCfi;
  }
  const commentMatch = (container.textContent ?? "").match(CFI_COMMENT_RE);
  if (commentMatch) {
    return commentMatch[1];
  }
  const textMatch = (container.textContent ?? "").match(/yh-cfi[=:]\s*(epubcfi\([\s\S]*?\))/i);
  return textMatch ? textMatch[1] : null;
}
function findSourcePathNear(container) {
  const span = container.querySelector("[data-yh-source-path]");
  return span?.dataset?.yhSourcePath ?? null;
}
function findEpubFileFromExportPath(exportPath, app) {
  const basename = exportPath.split("/").pop() ?? "";
  const candidates = [
    basename.replace(/-notes(?:-[^.]+)?\.md$/i, ""),
    basename.replace(/\.md$/i, "").replace(/^《/, "").replace(/》摘录$/, "")
  ].filter(Boolean);
  for (const candidate of candidates) {
    for (const ext of SOURCE_EXTENSIONS) {
      const file = app.vault.getFiles().find((item) => item.extension.toLowerCase() === ext && item.basename === candidate);
      if (file) {
        return file.path;
      }
    }
  }
  return null;
}

// src/readingNotes/readingNoteSync.ts
var import_obsidian23 = require("obsidian");
var ReadingNoteSync = class {
  constructor(app, store, binding, getFolder, getTags) {
    this.app = app;
    this.store = store;
    this.binding = binding;
    this.getFolder = getFolder;
    this.getTags = getTags;
    this.timers = /* @__PURE__ */ new Map();
    this.noteQueues = /* @__PURE__ */ new Map();
    this.disposed = false;
  }
  isProjecting(note) {
    return this.noteQueues.has(note.path);
  }
  schedule(file, delay = 300) {
    if (this.disposed || !isReadingNoteSource(file)) return;
    const pending2 = this.timers.get(file.path);
    if (pending2) clearTimeout(pending2);
    this.timers.set(file.path, setTimeout(() => {
      this.timers.delete(file.path);
      void this.sync(file).catch((error) => {
        console.error("yh-inklight: reading note sync failed", error);
        new import_obsidian23.Notice(`\u6279\u6CE8\u5DF2\u4FDD\u5B58\uFF0C\u9605\u8BFB\u7B14\u8BB0\u540C\u6B65\u5931\u8D25\uFF1A${error instanceof Error ? error.message : "\u8BF7\u7A0D\u540E\u91CD\u8BD5"}`);
      });
    }, delay));
  }
  async sync(file) {
    if (this.disposed || !isReadingNoteSource(file)) return;
    const note = await this.binding.openOrCreate(file, this.getFolder());
    const previous = this.noteQueues.get(note.path) ?? Promise.resolve();
    const job = previous.catch(() => void 0).then(async () => {
      if (this.disposed) return;
      const document2 = await this.store.getFreshDocument(file);
      if (document2.readingNoteBinding?.notePath !== note.path) {
        throw new Error("\u9605\u8BFB\u7B14\u8BB0\u7ED1\u5B9A\u5DF2\u53D8\u5316\uFF0C\u505C\u6B62\u5199\u5165\u65E7\u6587\u4EF6");
      }
      const projection = renderReadingNoteProjection(document2, this.getTags());
      await this.app.vault.process(note, (current) => {
        assertReadingNoteIdentity(current, file.path);
        return replaceManagedSection(current, projection);
      });
    });
    this.noteQueues.set(note.path, job);
    void job.then(
      () => {
        if (this.noteQueues.get(note.path) === job) this.noteQueues.delete(note.path);
      },
      () => {
        if (this.noteQueues.get(note.path) === job) this.noteQueues.delete(note.path);
      }
    );
    await job;
  }
  dispose() {
    this.disposed = true;
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }
  cancel(sourcePath) {
    const timer = this.timers.get(sourcePath);
    if (timer) clearTimeout(timer);
    this.timers.delete(sourcePath);
  }
};

// src/readingNotes/readingNoteLifecycle.ts
var import_obsidian24 = require("obsidian");
function movedNotePath(path, oldPath, newPath) {
  if (path === oldPath) return newPath;
  if (path.startsWith(`${oldPath}/`)) return `${newPath}${path.slice(oldPath.length)}`;
  return null;
}
var ReadingNoteLifecycle = class {
  constructor(app, store, sync, getTags) {
    this.app = app;
    this.store = store;
    this.sync = sync;
    this.getTags = getTags;
  }
  async onNoteRenamed(file, oldPath) {
    if (!(file instanceof import_obsidian24.TFolder) && (!(file instanceof import_obsidian24.TFile) || file.extension.toLowerCase() !== "md")) return;
    const documents = await this.store.getBoundDocuments(oldPath);
    for (const document2 of documents) {
      const binding = document2.readingNoteBinding;
      if (!binding) continue;
      const nextPath = movedNotePath(binding.notePath, oldPath, file.path);
      if (!nextPath) continue;
      const source = this.app.vault.getAbstractFileByPath(document2.filePath);
      if (!(source instanceof import_obsidian24.TFile) || !isReadingNoteSource(source)) continue;
      this.sync.cancel(source.path);
      await this.store.mutateDocument(source, (latest) => ({
        ...latest,
        readingNoteBinding: latest.readingNoteBinding?.notePath === binding.notePath ? { ...latest.readingNoteBinding, notePath: nextPath } : latest.readingNoteBinding,
        lastModified: (/* @__PURE__ */ new Date()).toISOString()
      }));
    }
  }
  async onNoteDeleted(file) {
    if (!(file instanceof import_obsidian24.TFolder) && (!(file instanceof import_obsidian24.TFile) || file.extension.toLowerCase() !== "md")) return;
    const documents = await this.store.getBoundDocuments(file.path);
    for (const document2 of documents) {
      const binding = document2.readingNoteBinding;
      if (!binding || !movedNotePath(binding.notePath, file.path, file.path)) continue;
      const source = this.app.vault.getAbstractFileByPath(document2.filePath);
      if (!(source instanceof import_obsidian24.TFile) || !isReadingNoteSource(source)) continue;
      this.sync.cancel(source.path);
      await this.store.mutateDocument(source, (latest) => ({
        ...latest,
        readingNoteBinding: latest.readingNoteBinding?.notePath === binding.notePath ? void 0 : latest.readingNoteBinding,
        lastModified: (/* @__PURE__ */ new Date()).toISOString()
      }));
      new import_obsidian24.Notice(`\u9605\u8BFB\u7B14\u8BB0\u5DF2\u5220\u9664\uFF0C${source.basename} \u7684\u7ED1\u5B9A\u5DF2\u6E05\u9664\uFF1B\u4E0B\u6B21\u6279\u6CE8\u4F1A\u521B\u5EFA\u65B0\u7B14\u8BB0\uFF0C\u624B\u5199\u5185\u5BB9\u4E0D\u4F1A\u6062\u590D\u3002`);
    }
  }
  async onSourceRenamed(source, oldPath, snapshot) {
    if (!isReadingNoteSource(source)) return;
    if (!snapshot && !await this.store.getExistingDocument(source)) return;
    const document2 = snapshot ?? await this.store.getFreshDocument(source);
    const notePath = document2.readingNoteBinding?.notePath;
    if (!notePath) return;
    const note = this.app.vault.getAbstractFileByPath(notePath);
    if (!(note instanceof import_obsidian24.TFile) || note.extension.toLowerCase() !== "md") {
      throw new Error(`\u7ED1\u5B9A\u7684\u9605\u8BFB\u7B14\u8BB0\u4E0D\u5B58\u5728\uFF1A${notePath}`);
    }
    const projection = renderReadingNoteProjection(document2, this.getTags());
    await this.app.vault.process(note, (content) => {
      const current = readReadingNoteIdentity(content).sourcePath;
      const from = current === document2.filePath ? current : oldPath;
      return rewriteReadingNoteSource(content, from, document2.filePath, projection);
    });
  }
};

// src/epub/EpubDeviceProfileStore.ts
var STORAGE_SCHEMA_VERSION = 1;
var DEVICE_CLASSES = ["desktop", "tablet", "phone"];
var READER_DEVICE_LABELS = {
  desktop: "\u684C\u9762",
  tablet: "\u5E73\u677F",
  phone: "\u624B\u673A"
};
function detectReaderDeviceClass(flags, viewportWidth = 0) {
  if (flags.isPhone) {
    return "phone";
  }
  if (flags.isTablet) {
    return "tablet";
  }
  if (flags.isDesktop || !flags.isMobile) {
    return "desktop";
  }
  return viewportWidth >= 720 ? "tablet" : "phone";
}
function getEpubDeviceProfileStorageKey(pluginId, vaultName) {
  const encodedVaultName = encodeURIComponent(vaultName.trim() || "vault");
  return pluginId + ":epub-reading-profiles:v" + STORAGE_SCHEMA_VERSION + ":" + encodedVaultName;
}
var EpubDeviceProfileStore = class {
  constructor(deviceClass, storage, storageKey, onStorageProblem) {
    this.deviceClass = deviceClass;
    this.storage = storage;
    this.storageKey = storageKey;
    this.onStorageProblem = onStorageProblem;
    this.loaded = false;
    this.record = this.emptyRecord();
    this.storageBroken = false;
    this.hasNotified = false;
  }
  getDeviceClass() {
    return this.deviceClass;
  }
  getDeviceLabel() {
    return READER_DEVICE_LABELS[this.deviceClass];
  }
  getProfile(globalProfile) {
    this.load();
    const fallback = normalizeEpubReadingProfile(globalProfile);
    const stored = this.record.profiles[this.deviceClass];
    return stored ? normalizeEpubReadingProfile({ ...fallback, ...stored }, fallback) : fallback;
  }
  setProfile(profile) {
    this.load();
    if (this.storageBroken) {
      return false;
    }
    const previous = this.record;
    this.record = {
      ...this.record,
      profiles: { ...this.record.profiles, [this.deviceClass]: normalizeEpubReadingProfile(profile) }
    };
    if (this.persist()) {
      return true;
    }
    this.record = previous;
    return false;
  }
  resetCurrentProfile() {
    this.load();
    if (this.storageBroken) {
      return false;
    }
    if (!this.record.profiles[this.deviceClass]) {
      return true;
    }
    const previous = this.record;
    const profiles = { ...this.record.profiles };
    delete profiles[this.deviceClass];
    this.record = { ...this.record, profiles };
    if (Object.keys(profiles).length === 0) {
      try {
        this.storage?.removeItem(this.storageKey);
        return true;
      } catch (error) {
        this.record = previous;
        this.markStorageProblem("\u5F53\u524D\u8BBE\u5907\u6392\u7248\u8BBE\u7F6E\u65E0\u6CD5\u6E05\u9664\uFF0C\u5DF2\u7EE7\u7EED\u4F7F\u7528\u73B0\u6709\u8BBE\u7F6E\u3002", error);
        return false;
      }
    }
    if (this.persist()) {
      return true;
    }
    this.record = previous;
    return false;
  }
  load() {
    if (this.loaded) {
      return;
    }
    this.loaded = true;
    if (!this.storage) {
      this.markStorageProblem("\u65E0\u6CD5\u4F7F\u7528\u672C\u673A\u6392\u7248\u8BBE\u7F6E\uFF0C\u5F53\u524D EPUB \u5C06\u4F7F\u7528\u540C\u6B65\u9ED8\u8BA4\u503C\u3002", new Error("localStorage unavailable"));
      return;
    }
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw);
      if (!this.isStoredDeviceProfiles(parsed)) {
        throw new Error("invalid device profile record");
      }
      this.record = {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        profiles: this.pickKnownProfiles(parsed.profiles)
      };
    } catch (error) {
      this.record = this.emptyRecord();
      this.markStorageProblem("\u672C\u673A\u6392\u7248\u8BBE\u7F6E\u5DF2\u635F\u574F\uFF0C\u5F53\u524D EPUB \u5C06\u4F7F\u7528\u540C\u6B65\u9ED8\u8BA4\u503C\u3002", error, false);
    }
  }
  persist() {
    if (!this.storage) {
      this.markStorageProblem("\u65E0\u6CD5\u4FDD\u5B58\u672C\u673A\u6392\u7248\u8BBE\u7F6E\uFF0C\u5F53\u524D\u4FEE\u6539\u4EC5\u5728\u672C\u6B21\u9605\u8BFB\u4E2D\u751F\u6548\u3002", new Error("localStorage unavailable"));
      return false;
    }
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.record));
      return true;
    } catch (error) {
      this.markStorageProblem("\u672C\u673A\u6392\u7248\u8BBE\u7F6E\u4FDD\u5B58\u5931\u8D25\uFF0C\u5F53\u524D\u4FEE\u6539\u4EC5\u5728\u672C\u6B21\u9605\u8BFB\u4E2D\u751F\u6548\u3002", error);
      return false;
    }
  }
  markStorageProblem(message, error, disableWrites = true) {
    if (disableWrites) {
      this.storageBroken = true;
    }
    if (!this.hasNotified) {
      this.hasNotified = true;
      this.onStorageProblem?.(message);
    }
    console.warn("yh-inklight: device profile storage problem", error);
  }
  emptyRecord() {
    return { schemaVersion: STORAGE_SCHEMA_VERSION, profiles: {} };
  }
  pickKnownProfiles(profiles) {
    const known = {};
    for (const deviceClass of DEVICE_CLASSES) {
      const profile = profiles[deviceClass];
      if (profile && typeof profile === "object") {
        known[deviceClass] = profile;
      }
    }
    return known;
  }
  isStoredDeviceProfiles(value) {
    if (!value || typeof value !== "object") {
      return false;
    }
    const candidate = value;
    return candidate.schemaVersion === STORAGE_SCHEMA_VERSION && Boolean(candidate.profiles) && typeof candidate.profiles === "object" && !Array.isArray(candidate.profiles);
  }
};

// main.ts
var YH_INKLIGHT_ICON = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">
    <path
      d="M18 27h19c7.2 0 13 5.8 13 13v38c-3.6-2.9-8-4.4-13-4.4H18V27Z"
      fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="6"
      stroke-linejoin="round"/>
    <path
      d="M82 27H63c-7.2 0-13 5.8-13 13v38c3.6-2.9 8-4.4 13-4.4h19V27Z"
      fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="6"
      stroke-linejoin="round"/>
    <path d="M50 40.5V78" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
    <path
      d="M50 11c-5.4 8.1-9.2 13-9.2 18.3a9.2 9.2 0 0 0 18.4 0C59.2 24 55.4 19.1 50 11Z"
      fill="currentColor"/>
    <path d="M28 48h13M28 59h10M59 48h13M62 59h10"
      stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
  </svg>
`;
var OverlayAnnotationsPlugin = class extends import_obsidian25.Plugin {
  constructor() {
    super(...arguments);
    this.settings = DEFAULT_SETTINGS;
    this.lastOpenedReadingNote = null;
    this.lastSelection = null;
    this.annotationUndo = null;
    this.markVersions = /* @__PURE__ */ new Map();
    this.relocationTimers = /* @__PURE__ */ new Map();
  }
  async onload() {
    (0, import_obsidian25.addIcon)("yh-inklight-icon", YH_INKLIGHT_ICON);
    await this.loadSettings();
    this.epubDeviceProfileStore = new EpubDeviceProfileStore(
      detectReaderDeviceClass(import_obsidian25.Platform, window.innerWidth),
      this.getLocalStorage(),
      getEpubDeviceProfileStorageKey(this.manifest.id, this.app.vault.getName()),
      (message) => new import_obsidian25.Notice(message, 7e3)
    );
    const vaultKey = this.getLocalVaultKey();
    this.bookCoverCache = new BookCoverCache(vaultKey, this.getIndexedDb());
    console.info(`yh-inklight loaded v${this.manifest.version}`);
    this.store = new AnnotationStore(this.app, () => this.settings.annotationTags, this.getLocalStorage(), vaultKey);
    await this.store.initialize();
    this.readingNotes = new ReadingNoteBindingService(this.app, this.store);
    this.readingNoteSync = new ReadingNoteSync(
      this.app,
      this.store,
      this.readingNotes,
      () => this.settings.readingNoteFolder,
      () => this.settings.annotationTags
    );
    this.readingNoteLifecycle = new ReadingNoteLifecycle(
      this.app,
      this.store,
      this.readingNoteSync,
      () => this.settings.annotationTags
    );
    this.store.setAnnotationChangeListener((file) => this.readingNoteSync.schedule(file));
    this.registerView(ANNOTATION_SIDEBAR_VIEW, (leaf) => new AnnotationSidebarView(leaf, this));
    this.registerView(
      EPUB_READER_VIEW_TYPE,
      (leaf) => new EpubReaderView(
        leaf,
        this.store,
        this.settings,
        (file) => void this.refreshAnnotations(file),
        (file, annotationId, label) => this.offerAnnotationUndo(file, annotationId, label),
        () => this.getEpubReadingProfile(),
        (profile) => this.updateEpubReadingProfile(profile),
        () => this.resetEpubReadingProfile(),
        this.bookCoverCache,
        (path) => this.refreshReadingLibrary(path),
        () => void this.activateSidebar(),
        (path) => {
          for (const panel of this.app.workspace.getLeavesOfType(ANNOTATION_SIDEBAR_VIEW)) {
            if (panel.view instanceof AnnotationSidebarView) panel.view.refreshChapterReview(path);
          }
        }
      )
    );
    try {
      this.registerExtensions([...SUPPORTED_BOOK_EXTENSIONS], EPUB_READER_VIEW_TYPE);
    } catch (error) {
      console.warn("yh-inklight: \u6CE8\u518C\u7535\u5B50\u4E66\u6269\u5C55\u540D\u5931\u8D25\uFF08\u53EF\u80FD\u4E0E\u5176\u4ED6\u63D2\u4EF6\u51B2\u7A81\uFF09", error);
    }
    this.registerView(
      EPUB_BOOKSHELF_VIEW_TYPE,
      (leaf) => new ReadingLibraryView(
        leaf,
        this.store,
        (file) => this.openEpubBook(file),
        (file) => this.openEpubBook(file),
        () => this.getEpubReadingProfile(),
        () => this.settings.pdfProgressTracking,
        this.bookCoverCache,
        `${this.manifest.id}:library-view:v1:${encodeURIComponent(vaultKey)}`
      )
    );
    this.registerEditorExtension([
      createHighlightExtension({
        getDocument: (filePath) => this.store.getCachedDocument(filePath),
        getVersion: (path) => this.markVersions.get(path) ?? 0,
        rememberSelection: (filePath, startOffset, endOffset, selectedText) => {
          this.lastSelection = { filePath, startOffset, endOffset, selectedText };
        }
      })
    ]);
    this.repair = new AnchorRepairView(this.app, this.store, (file) => this.refreshAnnotations(file));
    this.toolbar = new SelectionToolbar({
      repair: this.repair,
      onHighlight: (color, pdf) => this.createHighlight(color, pdf),
      onComment: (pdf) => this.createComment(pdf),
      onCopy: () => this.copySelection(),
      onOpenSidebar: () => this.activateSidebar()
    });
    this.popover = new AnnotationPopover({ app: this.app, component: this });
    this.pdfViewerAdapter = new PdfViewerAdapter(this.app, this);
    this.pdfLayer = new PdfAnnotationLayer({
      app: this.app,
      component: this,
      getSettings: () => this.settings,
      getDocument: (file) => this.store.getDocument(file),
      getCachedDocument: (filePath) => this.store.getCachedDocument(filePath),
      addHighlight: async (file, highlight, valid) => {
        await this.store.addPdfHighlight(file, highlight, valid);
        await this.refreshAnnotations(file);
        this.offerAnnotationUndo(file, highlight.id, "\u9AD8\u4EAE");
      },
      addComment: async (file, comment, valid) => {
        await this.store.addPdfComment(file, comment, valid);
        await this.refreshAnnotations(file);
        this.offerAnnotationUndo(file, comment.id, "\u6279\u6CE8");
      },
      updateComment: async (file, comment) => {
        await this.store.updatePdfComment(file, comment);
        await this.refreshAnnotations(file);
      },
      deleteAnnotation: async (file, annotationId) => {
        await this.store.removeAnnotation(file, annotationId);
        await this.refreshAnnotations(file);
      },
      saveProgress: async (file, progress) => {
        await this.store.savePdfProgress(file, progress);
      },
      getProgress: (file) => this.store.getPdfProgress(file),
      viewerAdapter: this.pdfViewerAdapter
    });
    this.annotationLinks = new AnnotationLinkService(this.app, this.store, {
      openMarkdown: (file, anchor, id) => this.openMarkdownAtAnchor(file, anchor, id),
      openPdf: (file, anchor) => this.openPdfAtAnchor(file, anchor),
      openEpub: (file, anchor, id) => this.openEpubAtAnchor(file, anchor.cfiRange, id)
    });
    this.addSettingTab(new AnnotationSettingsTab(this));
    this.registerRibbonIcons();
    this.registerCommands();
    this.registerEvents();
    this.pdfLayer.register();
    const gotoPageHandler = (event) => {
      const detail = event.detail;
      if (!detail?.page || detail.page < 1) return;
      void this.gotoPdfPage(detail.page);
    };
    document.addEventListener("yh-pdf-goto-page", gotoPageHandler);
    this.register(() => document.removeEventListener("yh-pdf-goto-page", gotoPageHandler));
    registerEpubGotoHandler(this, (file, cfi) => this.openEpubAtCfi(file, cfi));
    this.registerObsidianProtocolHandler("inklight", (params) => {
      void this.annotationLinks.open({
        file: readProtocolParam(params.file),
        id: readProtocolParam(params.id)
      });
    });
    this.registerObsidianProtocolHandler("inklight-epub", (params) => {
      const filePath = readProtocolParam(params.file);
      const cfi = readProtocolParam(params.cfi);
      if (filePath && cfi) {
        void this.annotationLinks.openLegacyEpub(filePath, cfi);
      }
    });
    this.registerMarkdownPostProcessor((element, context) => this.renderReadingHighlights(element, context));
  }
  onunload() {
    this.clearRelocationTimers();
    this.clearAnnotationUndo();
    this.store?.cancelRelocations();
    this.health?.close();
    this.repair?.dispose();
    this.readingNoteSync?.dispose();
    this.toolbar?.destroy();
    this.popover?.destroy();
    void this.bookCoverCache?.close();
  }
  async loadSettings() {
    const stored = await this.loadData() ?? {};
    const storedSettings = stored;
    const readingProfile = storedSettings.epubReadingProfile ? normalizeEpubReadingProfile(storedSettings.epubReadingProfile) : createEpubReadingProfileFromLegacy(storedSettings);
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...stored,
      annotationTags: normalizeAnnotationTags(stored.annotationTags),
      epubReadingProfile: readingProfile,
      readingNoteFolder: normalizeReadingNoteFolder(storedSettings.readingNoteFolder ?? DEFAULT_SETTINGS.readingNoteFolder) ?? DEFAULT_SETTINGS.readingNoteFolder,
      exportFolder: normalizeExportFolder(storedSettings.exportFolder) ?? DEFAULT_SETTINGS.exportFolder
    };
    if (!storedSettings.epubReadingProfile) {
      try {
        await this.saveData(this.settings);
      } catch (error) {
        console.warn("yh-inklight: EPUB \u9605\u8BFB\u6392\u7248\u8FC1\u79FB\u4FDD\u5B58\u5931\u8D25\uFF0C\u5C06\u5728\u4E0B\u6B21\u542F\u52A8\u91CD\u8BD5", error);
      }
    }
  }
  async saveSettings() {
    if (!this.settings.pdfProgressTracking) this.pdfLayer?.cancelProgress();
    await this.saveData(this.settings);
    await this.refreshAnnotations();
  }
  getEpubReadingProfile() {
    const globalProfile = this.settings.epubReadingProfile ? normalizeEpubReadingProfile(this.settings.epubReadingProfile) : createEpubReadingProfileFromLegacy(this.settings);
    return this.epubDeviceProfileStore?.getProfile(globalProfile) ?? globalProfile;
  }
  getEpubReadingDeviceLabel() {
    return this.epubDeviceProfileStore?.getDeviceLabel() ?? "\u684C\u9762";
  }
  async updateEpubReadingProfile(profile) {
    const normalized = normalizeEpubReadingProfile(profile);
    if (!this.epubDeviceProfileStore) {
      this.settings.epubReadingProfile = normalized;
      await this.saveSettings();
      return;
    }
    if (this.epubDeviceProfileStore.setProfile(normalized)) {
      this.refreshReadingSettings();
    }
  }
  async resetEpubReadingProfile() {
    if (this.epubDeviceProfileStore?.resetCurrentProfile()) {
      this.refreshReadingSettings();
    }
    return this.getEpubReadingProfile();
  }
  getLocalStorage() {
    try {
      return window.localStorage;
    } catch (error) {
      console.warn("yh-inklight: localStorage unavailable", error);
      return null;
    }
  }
  getIndexedDb() {
    try {
      return window.indexedDB ?? null;
    } catch {
      return null;
    }
  }
  getLocalVaultKey() {
    try {
      const adapter = this.app.vault.adapter;
      return adapter.getBasePath?.() || this.app.vault.getName();
    } catch {
      return this.app.vault.getName();
    }
  }
  refreshReadingLibrary(coverPath) {
    for (const leaf of this.app.workspace.getLeavesOfType(EPUB_BOOKSHELF_VIEW_TYPE)) {
      if (leaf.view instanceof ReadingLibraryView) {
        if (coverPath) leaf.view.coverUpdated(coverPath);
        else leaf.view.refresh();
      }
    }
  }
  refreshReadingSettings() {
    for (const { view } of this.app.workspace.getLeavesOfType(EPUB_READER_VIEW_TYPE)) {
      if (view instanceof EpubReaderView) view.refreshExternalSettings();
    }
    for (const { view } of this.app.workspace.getLeavesOfType(EPUB_BOOKSHELF_VIEW_TYPE)) {
      if (view instanceof ReadingLibraryView) view.refresh();
    }
  }
  async refreshAnnotations(changedFile) {
    for (const { view } of this.app.workspace.getLeavesOfType(ANNOTATION_SIDEBAR_VIEW)) {
      if (view instanceof AnnotationSidebarView) view.refreshSource(changedFile?.path);
    }
    if (!changedFile) {
      this.refreshReadingSettings();
      return;
    }
    if (changedFile.extension === "md") {
      const open = new Set(this.app.workspace.getLeavesOfType("markdown").map((leaf) => leaf.view.file?.path));
      for (const path of this.markVersions.keys()) if (!open.has(path)) this.markVersions.delete(path);
      if (!open.has(changedFile.path)) return;
      this.markVersions.set(changedFile.path, (this.markVersions.get(changedFile.path) ?? 0) + 1);
      this.app.workspace.updateOptions();
      await this.refreshActiveReadingViewHighlights(changedFile.path);
      return;
    }
    if (changedFile.extension === "pdf") {
      if (this.pdfLayer.getActiveFile() === changedFile) this.pdfLayer.refresh();
      return;
    }
    for (const { view } of this.app.workspace.getLeavesOfType(EPUB_READER_VIEW_TYPE)) {
      if (view instanceof EpubReaderView && view.file?.path === changedFile.path) view.refreshExternalAnnotations();
    }
  }
  /** 跳转到 PDF 指定页（侧栏批注卡片和深链回跳共用）。 */
  async gotoPdfPage(pageNumber) {
    const ok = await this.pdfViewerAdapter.goToPage(pageNumber, { flash: true, block: "center" });
    if (!ok) {
      new import_obsidian25.Notice(`\u672A\u627E\u5230\u7B2C ${pageNumber} \u9875`);
    }
  }
  registerRibbonIcons() {
    const icon = this.addRibbonIcon("highlighter", "\u6253\u5F00\u58A8\u5149\u6279\u6CE8", () => {
      void this.activateSidebar();
    });
    icon.addClass("yh-ribbon-icon");
    this.addRibbonIcon("library", "\u6253\u5F00\u9605\u8BFB\u8D44\u6599\u5E93", () => {
      void this.activateBookshelf();
    }).addClass("yh-library-ribbon");
  }
  registerCommands() {
    this.addCommand({
      id: "confirm-anchor-repair",
      name: "\u7528\u9009\u533A\u91CD\u65B0\u5B9A\u4F4D\u5931\u8054\u6279\u6CE8",
      checkCallback: (checking) => {
        if (!this.repair.available()) return false;
        if (!checking) void this.repair.confirmSelection();
        return true;
      }
    });
    this.addCommand({
      id: "annotation-health",
      name: "\u6279\u6CE8\u5065\u5EB7\u68C0\u67E5",
      callback: () => this.showAnnotationHealth()
    });
    this.addCommand({
      id: "epub-jump-back",
      name: "\u7535\u5B50\u4E66\uFF1A\u56DE\u5230\u8DF3\u8F6C\u524D",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(EpubReaderView);
        if (!view?.canJumpBack()) return false;
        if (!checking) view.jumpBack();
        return true;
      }
    });
    this.addCommand({
      id: "open-current-reading-note",
      name: "\u6253\u5F00\u5F53\u524D\u9605\u8BFB\u7B14\u8BB0",
      callback: () => {
        void this.openCurrentReadingNote();
      }
    });
    this.addCommand({
      id: "confirm-current-reading-note-binding",
      name: "\u786E\u8BA4\u5F53\u524D\u9605\u8BFB\u7B14\u8BB0\u7ED1\u5B9A",
      callback: () => {
        void this.confirmCurrentReadingNoteBinding();
      }
    });
    this.addCommand({
      id: "highlight-selection",
      name: "\u9AD8\u4EAE\u9009\u4E2D\u6587\u672C",
      hotkeys: [{ modifiers: ["Mod", "Shift"], key: "h" }],
      callback: () => this.createHighlight(this.settings.defaultHighlightColor)
    });
    this.addCommand({
      id: "add-sticky-note",
      name: "\u4E3A\u9009\u4E2D\u6587\u672C\u6DFB\u52A0\u4FBF\u7B7E",
      hotkeys: [{ modifiers: ["Mod", "Alt"], key: "m" }],
      callback: () => this.createComment()
    });
    this.addCommand({
      id: "open-annotation-sidebar",
      name: "\u6253\u5F00\u6279\u6CE8\u603B\u89C8",
      callback: () => this.activateSidebar()
    });
    this.addCommand({
      id: "open-epub-bookshelf",
      name: "\u6253\u5F00\u9605\u8BFB\u8D44\u6599\u5E93",
      callback: () => this.activateBookshelf()
    });
    this.addCommand({
      id: "show-pdf-outline",
      name: "\u663E\u793A PDF \u76EE\u5F55",
      callback: async () => {
        if (!this.pdfLayer.isPdfActive()) {
          new import_obsidian25.Notice("\u8BF7\u5148\u6253\u5F00\u4E00\u4E2A PDF \u6587\u4EF6");
          return;
        }
        const outline = await this.pdfLayer.getOutline();
        if (outline.length === 0) {
          new import_obsidian25.Notice("\u8BE5 PDF \u6CA1\u6709\u76EE\u5F55");
          return;
        }
        const lines = outline.map((item) => {
          const pageInfo = item.pageNumber > 0 ? ` \u2192 p.${item.pageNumber}` : "";
          const children = item.children.filter((c2) => c2.pageNumber > 0).map((c2) => `  \u2514 ${c2.title} \u2192 p.${c2.pageNumber}`).join("\n");
          return `${item.title}${pageInfo}${children ? "\n" + children : ""}`;
        });
        new import_obsidian25.Notice(`PDF \u76EE\u5F55\uFF08${outline.length} \u9879\uFF09\uFF1A
${lines.slice(0, 8).join("\n")}`);
      }
    });
    this.addCommand({
      id: "test-annotation-storage",
      name: "\u6D4B\u8BD5\u58A8\u5149\u6279\u6CE8\u5B58\u50A8",
      callback: async () => {
        try {
          const path = await this.store.testWriteAccess();
          new import_obsidian25.Notice(`\u58A8\u5149\u6279\u6CE8\u5B58\u50A8\u53EF\u5199\uFF1A${path}`);
        } catch {
          new import_obsidian25.Notice("\u58A8\u5149\u6279\u6CE8\u5B58\u50A8\u4E0D\u53EF\u5199\uFF0C\u8BF7\u68C0\u67E5 .obsidian-annotations \u76EE\u5F55\u6743\u9650\u6216\u540C\u6B65\u72B6\u6001\u3002");
        }
      }
    });
  }
  async openCurrentReadingNote(file = this.app.workspace.getActiveFile()) {
    if (!file) {
      new import_obsidian25.Notice("\u8BF7\u5148\u6253\u5F00 PDF \u6216\u7535\u5B50\u4E66\u6587\u4EF6");
      return;
    }
    if (file.path === this.lastOpenedReadingNote?.notePath) {
      const source = this.app.vault.getAbstractFileByPath(this.lastOpenedReadingNote.sourcePath);
      if (source instanceof import_obsidian25.TFile) file = source;
    }
    try {
      const note = await this.readingNotes.openOrCreate(file, this.settings.readingNoteFolder);
      this.lastOpenedReadingNote = { sourcePath: file.path, notePath: note.path };
      await this.app.workspace.getLeaf("tab").openFile(note);
      this.readingNoteSync.schedule(file, 0);
    } catch (error) {
      new import_obsidian25.Notice(error instanceof Error ? error.message : "\u9605\u8BFB\u7B14\u8BB0\u6253\u5F00\u5931\u8D25");
      console.error("yh-inklight: reading note binding failed", error);
    }
  }
  async confirmCurrentReadingNoteBinding(file = this.app.workspace.getActiveFile()) {
    if (!file || !isReadingNoteSource(file)) {
      new import_obsidian25.Notice("\u8BF7\u5148\u6253\u5F00 PDF \u6216\u7535\u5B50\u4E66\u6587\u4EF6");
      return;
    }
    try {
      const document2 = await this.store.getFreshDocument(file);
      const notePath = document2.readingNoteBinding?.notePath;
      const note = notePath ? this.app.vault.getAbstractFileByPath(notePath) : null;
      if (!(note instanceof import_obsidian25.TFile)) throw new Error("\u5F53\u524D\u6587\u4EF6\u6CA1\u6709\u53EF\u786E\u8BA4\u7684\u9605\u8BFB\u7B14\u8BB0\u7ED1\u5B9A");
      const identity = readReadingNoteIdentity(await this.app.vault.read(note));
      if (identity.sourcePath === file.path) {
        new import_obsidian25.Notice("\u9605\u8BFB\u7B14\u8BB0\u6765\u6E90\u5DF2\u4E0E\u5F53\u524D\u6587\u4EF6\u4E00\u81F4");
        return;
      }
      const confirmed = await new ConfirmReadingNoteBindingModal(this.app, note.path, identity.sourcePath, file.path).openAndRead();
      if (!confirmed) return;
      await this.readingNotes.confirmSource(file);
      this.readingNoteSync.schedule(file, 0);
      new import_obsidian25.Notice("\u5DF2\u786E\u8BA4\u9605\u8BFB\u7B14\u8BB0\u6765\u6E90\uFF0C\u6B63\u5728\u540C\u6B65\u6279\u6CE8");
    } catch (error) {
      new import_obsidian25.Notice(error instanceof Error ? error.message : "\u9605\u8BFB\u7B14\u8BB0\u7ED1\u5B9A\u786E\u8BA4\u5931\u8D25");
      console.error("yh-inklight: reading note confirmation failed", error);
    }
  }
  clearRelocationTimers() {
    for (const timer of this.relocationTimers.values()) window.clearTimeout(timer);
    this.relocationTimers.clear();
  }
  registerEvents() {
    this.registerEvent(this.app.vault.on("delete", (file) => {
      if (this.lastOpenedReadingNote && (this.lastOpenedReadingNote.notePath === file.path || this.lastOpenedReadingNote.notePath.startsWith(`${file.path}/`))) {
        this.lastOpenedReadingNote = null;
      }
      void this.readingNoteLifecycle.onNoteDeleted(file).catch((error) => {
        console.error("yh-inklight: reading note delete migration failed", error);
        new import_obsidian25.Notice("\u9605\u8BFB\u7B14\u8BB0\u7ED1\u5B9A\u6E05\u7406\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5 sidecar \u72B6\u6001");
      });
      if (file instanceof import_obsidian25.TFile && SUPPORTED_BOOK_EXTENSIONS.includes(file.extension.toLowerCase())) {
        void this.bookCoverCache.remove(file.path);
      } else if (file instanceof import_obsidian25.TFolder) {
        void this.bookCoverCache.removeUnder(file.path);
      }
    }));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      if (this.lastOpenedReadingNote?.notePath === oldPath || this.lastOpenedReadingNote?.notePath.startsWith(`${oldPath}/`)) {
        this.lastOpenedReadingNote.notePath = `${file.path}${this.lastOpenedReadingNote.notePath.slice(oldPath.length)}`;
      }
      void this.readingNoteLifecycle.onNoteRenamed(file, oldPath).catch((error) => {
        console.error("yh-inklight: reading note rename migration failed", error);
        new import_obsidian25.Notice("\u9605\u8BFB\u7B14\u8BB0\u8DEF\u5F84\u8FC1\u79FB\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u7ED1\u5B9A\u72B6\u6001");
      });
      const oldExtension = oldPath.split(".").pop()?.toLowerCase() ?? "";
      if (file instanceof import_obsidian25.TFile && SUPPORTED_BOOK_EXTENSIONS.includes(oldExtension)) {
        void this.bookCoverCache.remove(oldPath);
      } else if (file instanceof import_obsidian25.TFolder) {
        void this.bookCoverCache.removeUnder(oldPath);
      }
    }));
    this.registerDomEvent(document, "click", (event) => {
      void this.handleAnnotationClick(event);
    });
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (!(file instanceof import_obsidian25.TFile) || file.extension !== "md") return;
        this.store.invalidateRelocation(file);
        window.clearTimeout(this.relocationTimers.get(file));
        const path = file.path;
        this.relocationTimers.set(file, window.setTimeout(() => {
          this.relocationTimers.delete(file);
          if (file.path !== path || this.app.vault.getAbstractFileByPath(path) !== file) return;
          void this.store.relocateMarkdown(file).then((changed) => {
            if (changed) return this.refreshAnnotations(file);
          }).catch((error) => console.error("yh-inklight: Markdown relocation failed", error));
        }, 160));
      })
    );
    this.registerEvent(
      this.app.vault.on("rename", async (file, oldPath) => {
        if (!this.settings.migrateOnRename || !(file instanceof import_obsidian25.TFile)) {
          return;
        }
        const ext = file.extension.toLowerCase();
        const isMarkdown = ext === "md";
        const isBook = SUPPORTED_BOOK_EXTENSIONS.includes(ext);
        if (!isMarkdown && !isBook && ext !== "pdf") {
          return;
        }
        const destination = file.path;
        try {
          this.readingNoteSync.cancel(oldPath);
          await this.store.migrateFilePath(oldPath, file, (document2) => this.readingNoteLifecycle.onSourceRenamed(file, oldPath, document2));
          if (this.lastOpenedReadingNote?.sourcePath === oldPath) {
            this.lastOpenedReadingNote.sourcePath = destination;
          }
          if (file.path === destination) await this.refreshAnnotations(file);
        } catch (error) {
          console.error("yh-inklight: file rename migration failed", error);
          new import_obsidian25.Notice("\u6279\u6CE8\u8FC1\u79FB\u672A\u5B8C\u6210\uFF0C\u8BF7\u5907\u4EFD .obsidian-annotations \u5E76\u6838\u5BF9\u6765\u6E90\u4E0E\u9605\u8BFB\u7B14\u8BB0", 8e3);
        }
      })
    );
    this.registerEvent(
      this.app.workspace.on("file-open", async (file) => {
        this.clearRelocationTimers();
        this.store.cancelRelocations();
        if (file instanceof import_obsidian25.TFile && ["md", "pdf"].includes(file.extension.toLowerCase())) {
          this.popover.hide();
          await this.store.getDocument(file);
          await this.refreshAnnotations(file);
        }
      })
    );
  }
  targetsPdf(fromPdfToolbar) {
    const workspace = this.app.workspace;
    return fromPdfToolbar || workspace.activeLeaf?.view.getViewType() === "pdf" || workspace.getActiveFile()?.extension.toLowerCase() === "pdf" || !!activeDocument.getSelection()?.anchorNode?.parentElement?.closest(".pdf-embed, .pdf-container, .pdf-viewer");
  }
  async createHighlight(color, fromPdfToolbar = false) {
    if (this.targetsPdf(fromPdfToolbar)) {
      this.toolbar.hide();
      await this.pdfLayer.createHighlight(color);
      return;
    }
    const snapshot = await this.resolveSelection();
    if (!snapshot) {
      new import_obsidian25.Notice("\u8BF7\u5148\u9009\u4E2D\u6587\u672C\u3002");
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(snapshot.filePath);
    if (!(file instanceof import_obsidian25.TFile)) {
      return;
    }
    const highlight = {
      id: crypto.randomUUID(),
      color,
      anchor: createAnchorForSnapshot(await this.app.vault.cachedRead(file), snapshot),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await this.store.addHighlight(file, highlight);
    await this.refreshAnnotations(file);
    this.offerAnnotationUndo(file, highlight.id, "\u9AD8\u4EAE");
    this.toolbar.hide();
  }
  async createComment(fromPdfToolbar = false) {
    if (this.targetsPdf(fromPdfToolbar)) {
      this.toolbar.hide();
      const intent = this.pdfLayer.beginSelection();
      if (!intent) return;
      try {
        await new CommentModal(
          this.app,
          this.settings.annotationTags,
          "",
          "",
          void 0,
          (note2) => this.pdfLayer.createComment(
            intent,
            this.settings.defaultHighlightColor,
            note2.content,
            this.settings.defaultAuthor,
            note2.legacyTitle,
            note2.tagId,
            note2.tagLabelSnapshot
          )
        ).openAndRead();
      } finally {
        this.pdfLayer.cancelSelection(intent);
      }
      return;
    }
    const snapshot = await this.resolveSelection();
    if (!snapshot) {
      new import_obsidian25.Notice("\u8BF7\u5148\u9009\u4E2D\u6587\u672C\u3002");
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(snapshot.filePath);
    if (!(file instanceof import_obsidian25.TFile)) {
      return;
    }
    const note = await new CommentModal(this.app, this.settings.annotationTags, "", "").openAndRead();
    if (note === null) {
      return;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const comment = {
      id: crypto.randomUUID(),
      anchor: createAnchorForSnapshot(await this.app.vault.cachedRead(file), snapshot),
      title: note.legacyTitle,
      tagId: note.tagId,
      tagLabelSnapshot: note.tagLabelSnapshot,
      content: note.content,
      color: this.settings.defaultHighlightColor,
      position: { offsetX: 20, offsetY: 0 },
      collapsed: false,
      author: this.settings.defaultAuthor,
      createdAt: now,
      updatedAt: now,
      replies: [],
      resolved: false
    };
    await this.store.addComment(file, comment);
    await this.refreshAnnotations(file);
    this.toolbar.hide();
  }
  async refreshActiveReadingViewHighlights(filePath) {
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof import_obsidian25.TFile)) {
      return;
    }
    const document2 = this.store.getCachedDocument(filePath) ?? await this.store.getDocument(file);
    const marks = [...document2.highlights, ...document2.comments].filter((item) => !item.orphaned);
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (!(view instanceof import_obsidian25.MarkdownView) || view.file?.path !== filePath) {
        continue;
      }
      const previewRoot = findPreviewRoot(view);
      if (previewRoot) {
        refreshReadingViewHighlights(previewRoot, marks);
        continue;
      }
      const previewMode = view.previewMode;
      if (previewMode?.rerender) {
        await previewMode.rerender(true);
        const rerenderedRoot = findPreviewRoot(view);
        if (rerenderedRoot) {
          refreshReadingViewHighlights(rerenderedRoot, marks);
        }
      }
    }
  }
  offerAnnotationUndo(file, annotationId, label) {
    this.clearAnnotationUndo();
    const message = createFragment();
    message.appendChild(createSpan({ text: `\u5DF2\u6DFB\u52A0${label} ` }));
    const undoButton = createEl("button", {
      cls: "mod-cta",
      text: "\u64A4\u9500",
      attr: { type: "button" }
    });
    message.appendChild(undoButton);
    const notice = new import_obsidian25.Notice(message, 7e3);
    const timer = window.setTimeout(() => {
      if (this.annotationUndo?.annotationId === annotationId) {
        this.annotationUndo = null;
      }
    }, 7e3);
    this.annotationUndo = { file, filePath: file.path, annotationId, label, timer, notice };
    undoButton.addEventListener("click", () => {
      void this.undoLatestHighlight(annotationId);
    });
  }
  async undoLatestHighlight(annotationId) {
    const pending2 = this.annotationUndo;
    if (!pending2 || pending2.annotationId !== annotationId) {
      return;
    }
    this.clearAnnotationUndo();
    const file = this.app.vault.getAbstractFileByPath(pending2.filePath);
    if (!(file instanceof import_obsidian25.TFile) || file !== pending2.file || file.path !== pending2.filePath) {
      new import_obsidian25.Notice("\u6765\u6E90\u5DF2\u53D8\u5316\uFF0C\u65E0\u6CD5\u64A4\u9500\u3002");
      return;
    }
    try {
      await this.store.removeAnnotation(file, pending2.annotationId);
    } catch {
      new import_obsidian25.Notice("\u672A\u786E\u8BA4\u64A4\u9500\uFF0C\u8BF7\u5237\u65B0\u5E76\u6838\u5BF9\u6279\u6CE8\u53CA\u5176\u5173\u8054\u3002");
      return;
    }
    try {
      await this.refreshAnnotations(file);
      new import_obsidian25.Notice(`\u5DF2\u64A4\u9500${pending2.label}`);
    } catch {
      new import_obsidian25.Notice("\u64A4\u9500\u5DF2\u4FDD\u5B58\uFF0C\u8BF7\u5237\u65B0\u6279\u6CE8\u89C6\u56FE\u3002");
    }
  }
  clearAnnotationUndo() {
    if (!this.annotationUndo) {
      return;
    }
    window.clearTimeout(this.annotationUndo.timer);
    this.annotationUndo.notice.hide();
    this.annotationUndo = null;
  }
  async resolveSelection() {
    const editor = this.activeEditor();
    if (editor?.file) {
      const selectedText2 = editor.editor.getSelection();
      if (selectedText2) {
        const from = editor.editor.posToOffset(editor.editor.getCursor("from"));
        const to = editor.editor.posToOffset(editor.editor.getCursor("to"));
        this.lastSelection = { filePath: editor.file.path, startOffset: from, endOffset: to, selectedText: selectedText2 };
        return this.lastSelection;
      }
    }
    const file = this.app.workspace.getActiveFile();
    const selection = window.getSelection();
    const selectedText = selection?.toString().replace(/\r\n/g, "\n").trim() ?? "";
    if (file && selectedText) {
      const source = await this.app.vault.cachedRead(file);
      const located = locateRenderedSelectionInSource(
        source,
        selectedText,
        selection ? renderedOccurrenceBeforeSelection(selection, selectedText) : 0,
        selection ? isSelectionInsideCallout(selection) : false
      );
      if (located) {
        this.lastSelection = {
          filePath: file.path,
          startOffset: located.startOffset,
          endOffset: located.endOffset,
          selectedText
        };
        return this.lastSelection;
      }
    }
    if (file && this.lastSelection?.filePath === file.path) {
      return this.lastSelection;
    }
    this.lastSelection = null;
    return null;
  }
  activeEditor() {
    const view = this.app.workspace.getActiveViewOfType(import_obsidian25.MarkdownView);
    return view ? { editor: view.editor, file: view.file } : null;
  }
  showAnnotationHealth() {
    this.health?.close();
    this.health = new AnnotationHealth(this.app, this.store);
    this.health.open();
  }
  chapterReader(path) {
    for (const leaf of this.app.workspace.getLeavesOfType(EPUB_READER_VIEW_TYPE)) {
      if (leaf.view instanceof EpubReaderView && leaf.view.file?.path === path) return leaf.view;
    }
    return void 0;
  }
  async activateSidebar() {
    const sourceFile = this.app.workspace.getActiveFile();
    let leaf = this.app.workspace.getLeavesOfType(ANNOTATION_SIDEBAR_VIEW)[0];
    if (!leaf) {
      const nextLeaf = this.app.workspace.getRightLeaf(false);
      if (!nextLeaf) {
        return;
      }
      leaf = nextLeaf;
      await leaf.setViewState({ type: ANNOTATION_SIDEBAR_VIEW, active: true });
    }
    await this.app.workspace.revealLeaf(leaf);
    const view = leaf.view;
    if (view instanceof AnnotationSidebarView) {
      view.setSourceFile(sourceFile);
      view.requestRender();
    }
  }
  async activateBookshelf() {
    let leaf = this.app.workspace.getLeavesOfType(EPUB_BOOKSHELF_VIEW_TYPE)[0];
    if (!leaf) {
      const nextLeaf = this.app.workspace.getRightLeaf(false);
      if (!nextLeaf) {
        return;
      }
      leaf = nextLeaf;
      await leaf.setViewState({ type: EPUB_BOOKSHELF_VIEW_TYPE, active: true });
    }
    await this.app.workspace.revealLeaf(leaf);
  }
  async openEpubBook(file) {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
    this.app.workspace.revealLeaf(leaf);
  }
  async copyAnnotationLink(filePath, annotationId) {
    await navigator.clipboard.writeText(this.annotationLinks.createUri(filePath, annotationId));
    new import_obsidian25.Notice("\u5DF2\u590D\u5236\u6279\u6CE8\u94FE\u63A5");
  }
  async openMarkdownAtAnchor(file, anchor, annotationId) {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
    this.app.workspace.revealLeaf(leaf);
    const view = leaf.view instanceof import_obsidian25.MarkdownView ? leaf.view : this.app.workspace.getActiveViewOfType(import_obsidian25.MarkdownView);
    if (!view) {
      return false;
    }
    const from = view.editor.offsetToPos(anchor.startOffset);
    const to = view.editor.offsetToPos(anchor.endOffset);
    view.editor.setSelection(from, to);
    view.editor.scrollIntoView({ from, to }, true);
    window.setTimeout(() => {
      const target = document.querySelector(`[data-yh-id="${CSS.escape(annotationId)}"]`);
      target?.addClass("yh-flash-target");
      window.setTimeout(() => target?.removeClass("yh-flash-target"), 850);
    }, 100);
    return true;
  }
  async openPdfAtAnchor(file, anchor) {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
    this.app.workspace.revealLeaf(leaf);
    for (let attempt = 0; attempt < 30; attempt += 1) {
      if (this.pdfLayer.isPdfActive() && await this.pdfViewerAdapter.goToPage(anchor.pageNumber, { flash: true, block: "center" })) {
        return true;
      }
      await new Promise((resolve) => window.setTimeout(resolve, 100));
    }
    new import_obsidian25.Notice("PDF \u9605\u8BFB\u89C6\u56FE\u672A\u80FD\u53CA\u65F6\u5C31\u7EEA");
    return false;
  }
  async openEpubAtAnchor(file, cfi, annotationId) {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
    this.app.workspace.revealLeaf(leaf);
    const opened = await this.navigateEpubToCfi(file, cfi);
    if (opened && annotationId) {
      window.setTimeout(() => {
        const target = document.querySelector(`[data-yh-id="${CSS.escape(annotationId)}"]`);
        target?.addClass("yh-flash-target");
        window.setTimeout(() => target?.removeClass("yh-flash-target"), 850);
      }, 100);
    }
    return opened;
  }
  /**
   * 打开 EPUB 文件并导航到指定 CFI 位置。
   * 供 EpubGotoHandler（摘录回跳）和 Obsidian 协议处理器调用。
   */
  async openEpubAtCfi(filePath, cfi) {
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof import_obsidian25.TFile) || !SUPPORTED_BOOK_EXTENSIONS.includes(file.extension.toLowerCase())) {
      new import_obsidian25.Notice("\u65E0\u6CD5\u627E\u5230\u5BF9\u5E94\u7684\u7535\u5B50\u4E66\u6587\u4EF6");
      return;
    }
    await this.openEpubAtAnchor(file, cfi, "");
  }
  /**
   * 在已打开的 EPUB 视图中导航到指定 CFI。
   * 统一的跳转入口：openEpubAtCfi（摘录回跳/协议跳转）与侧栏 jumpTo 的 epub 分支都走这里，
   * 避免重复的「查 leaf → 调 navigateToCfi → 重试」逻辑散落多处。
   * 含轮询重试：视图刚 openFile 后 navigateToCfi 可能尚未就绪，每 200ms 重试直至成功。
   */
  async navigateEpubToCfi(file, cfi) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const epubLeaf = this.app.workspace.getLeavesOfType(EPUB_READER_VIEW_TYPE).find(
        (l3) => l3.view.file?.path === file.path
      );
      const epubView = epubLeaf?.view;
      if (typeof epubView?.navigateToCfi === "function") {
        epubView.navigateToCfi(cfi);
        return true;
      }
      await new Promise((resolve) => window.setTimeout(resolve, 100));
    }
    new import_obsidian25.Notice("\u7535\u5B50\u4E66\u9605\u8BFB\u89C6\u56FE\u672A\u80FD\u53CA\u65F6\u5C31\u7EEA");
    return false;
  }
  copySelection() {
    const text2 = window.getSelection()?.toString() || this.activeEditor()?.editor.getSelection() || "";
    if (text2) {
      navigator.clipboard.writeText(text2);
      new import_obsidian25.Notice("Copied selection");
    }
  }
  async handleAnnotationClick(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      this.popover.hide();
      return;
    }
    const mark = target.closest(".yh-highlight, .yh-reading-highlight");
    if (!mark) {
      if (!target.closest(".yh-annotation-popover")) {
        this.popover.hide();
      }
      return;
    }
    const annotationId = mark.dataset.yhId;
    const file = this.app.workspace.getActiveFile();
    if (!annotationId || !(file instanceof import_obsidian25.TFile)) {
      return;
    }
    const document2 = this.store.getCachedDocument(file.path) ?? await this.store.getDocument(file);
    const primary = document2.comments.find((comment) => comment.id === annotationId) ?? document2.highlights.find((highlight) => highlight.id === annotationId);
    if (!primary) {
      unwrapStaleHighlight(mark);
      return;
    }
    const sameAnchorComments = document2.comments.filter((comment) => {
      return comment.id !== primary.id && !comment.orphaned && comment.anchor.startOffset === primary.anchor.startOffset && comment.anchor.endOffset === primary.anchor.endOffset;
    });
    const items = [primary, ...sameAnchorComments].map((annotation) => AnnotationPopover.itemFromAnnotation(annotation));
    event.preventDefault();
    event.stopPropagation();
    this.popover.show({
      rect: mark.getBoundingClientRect(),
      sourcePath: file.path,
      items
    });
  }
  async renderReadingHighlights(element, context) {
    if (!context.sourcePath) {
      return;
    }
    await sleep(100);
    const file = this.app.vault.getAbstractFileByPath(context.sourcePath);
    if (!(file instanceof import_obsidian25.TFile)) {
      return;
    }
    const document2 = await this.store.getDocument(file);
    const marks = [...document2.highlights, ...document2.comments].filter((item) => !item.orphaned);
    installReadingViewHighlights({
      root: element,
      context,
      marks,
      getMarks: () => {
        const latest = this.store.getCachedDocument(file.path);
        return latest ? [...latest.highlights, ...latest.comments].filter((item) => !item.orphaned) : marks;
      }
    });
  }
};
function locateRenderedSelectionInSource(source, selectedText, occurrenceIndex = 0, preferRendered = false) {
  const exact = nthIndexOf(source, selectedText, occurrenceIndex);
  if (exact >= 0) {
    return {
      startOffset: exact,
      endOffset: exact + selectedText.length
    };
  }
  if (preferRendered) {
    const rendered = locateSelectionIgnoringQuoteMarkers(source, selectedText, occurrenceIndex);
    if (rendered) {
      return rendered;
    }
  }
  return locateSelectionIgnoringQuoteMarkers(source, selectedText, occurrenceIndex);
}
function createAnchorForSnapshot(source, snapshot) {
  const anchor = createTextAnchor(source, snapshot.startOffset, snapshot.endOffset);
  const selectedText = snapshot.selectedText.replace(/\r\n/g, "\n").trim();
  const sourceText = anchor.selectedText.replace(/\r\n/g, "\n").trim();
  if (!selectedText || selectedText === sourceText) {
    return anchor;
  }
  return {
    ...anchor,
    selectedText
  };
}
function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
function findPreviewRoot(view) {
  const previewMode = view.previewMode;
  return view.containerEl.querySelector(".markdown-preview-view") ?? view.containerEl.querySelector(".markdown-preview-section") ?? view.containerEl.querySelector(".mod-preview") ?? previewMode?.containerEl?.querySelector(".markdown-preview-section") ?? previewMode?.containerEl ?? null;
}
function unwrapStaleHighlight(mark) {
  const parent = mark.parentNode;
  if (!parent) {
    mark.remove();
    return;
  }
  while (mark.firstChild) {
    parent.insertBefore(mark.firstChild, mark);
  }
  parent.removeChild(mark);
  parent.normalize();
}
function locateSelectionIgnoringQuoteMarkers(source, selectedText, occurrenceIndex = 0) {
  const normalizedSelection = selectedText.replace(/\r\n/g, "\n");
  const sourceToRendered = [];
  let rendered = "";
  let lineStart = true;
  let quotePrefix = false;
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (lineStart && char === ">") {
      quotePrefix = true;
      lineStart = false;
      index += 1;
      continue;
    }
    if (quotePrefix && char === " ") {
      quotePrefix = false;
      index += 1;
      continue;
    }
    if (!quotePrefix && char === "[" && source.slice(index).match(/^\[![\w-]+\]/)) {
      while (index < source.length && source[index] !== "\n") {
        index += 1;
      }
      quotePrefix = false;
      continue;
    }
    quotePrefix = false;
    rendered += char;
    sourceToRendered.push(index);
    lineStart = char === "\n";
    index += 1;
  }
  const renderedStart = nthIndexOf(rendered, normalizedSelection, occurrenceIndex);
  if (renderedStart < 0) {
    return null;
  }
  const renderedEnd = renderedStart + normalizedSelection.length - 1;
  return {
    startOffset: sourceToRendered[renderedStart],
    endOffset: sourceToRendered[renderedEnd] + 1
  };
}
function renderedOccurrenceBeforeSelection(selection, selectedText) {
  if (!selection.rangeCount || !selectedText) {
    return 0;
  }
  const range = selection.getRangeAt(0);
  const root = selectionRoot(range);
  if (!root) {
    return 0;
  }
  const before = document.createRange();
  before.selectNodeContents(root);
  before.setEnd(range.startContainer, range.startOffset);
  const beforeText = before.toString().replace(/\r\n/g, "\n");
  before.detach();
  return countOccurrences(beforeText, selectedText);
}
function selectionRoot(range) {
  const container = range.commonAncestorContainer instanceof HTMLElement ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
  return container?.closest(".markdown-preview-view") ?? container?.closest(".markdown-preview-section") ?? container?.closest(".mod-preview") ?? null;
}
function isSelectionInsideCallout(selection) {
  if (!selection.rangeCount) {
    return false;
  }
  const range = selection.getRangeAt(0);
  const container = range.commonAncestorContainer instanceof HTMLElement ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
  return Boolean(container?.closest(".callout, .callout-content"));
}
function countOccurrences(source, target) {
  if (!target) {
    return 0;
  }
  let count = 0;
  let cursor = source.indexOf(target);
  while (cursor >= 0) {
    count += 1;
    cursor = source.indexOf(target, cursor + target.length);
  }
  return count;
}
function nthIndexOf(source, target, occurrenceIndex) {
  if (!target) {
    return -1;
  }
  let cursor = source.indexOf(target);
  let seen = 0;
  while (cursor >= 0) {
    if (seen >= occurrenceIndex) {
      return cursor;
    }
    seen += 1;
    cursor = source.indexOf(target, cursor + target.length);
  }
  return -1;
}
var ConfirmReadingNoteBindingModal = class extends import_obsidian25.Modal {
  constructor(app, notePath, previousSource, nextSource) {
    super(app);
    this.notePath = notePath;
    this.previousSource = previousSource;
    this.nextSource = nextSource;
    this.resolveResult = null;
  }
  openAndRead() {
    return new Promise((resolve) => {
      this.resolveResult = resolve;
      this.open();
    });
  }
  onOpen() {
    this.contentEl.empty();
    this.contentEl.createEl("h2", { text: "\u786E\u8BA4\u9605\u8BFB\u7B14\u8BB0\u7ED1\u5B9A" });
    this.contentEl.createEl("p", { text: `\u9605\u8BFB\u7B14\u8BB0\uFF1A${this.notePath}` });
    this.contentEl.createEl("p", { text: `\u7B14\u8BB0\u5F53\u524D\u6765\u6E90\uFF1A${this.previousSource}` });
    this.contentEl.createEl("p", { text: `\u5C06\u6539\u4E3A\uFF1A${this.nextSource}` });
    const actions = this.contentEl.createDiv({ cls: "modal-button-container" });
    actions.createEl("button", { text: "\u53D6\u6D88" }).addEventListener("click", () => this.close());
    actions.createEl("button", { text: "\u786E\u8BA4\u7ED1\u5B9A", cls: "mod-cta" }).addEventListener("click", () => {
      this.resolveResult?.(true);
      this.resolveResult = null;
      this.close();
    });
  }
  onClose() {
    this.resolveResult?.(false);
    this.resolveResult = null;
    this.contentEl.empty();
  }
};
var CommentModal = class extends import_obsidian25.Modal {
  constructor(app, tags, initialTitle, initialContent, initialTagId, submitPdf) {
    super(app);
    this.tags = tags;
    this.initialTitle = initialTitle;
    this.initialContent = initialContent;
    this.initialTagId = initialTagId;
    this.submitPdf = submitPdf;
    this.value = null;
  }
  openAndRead() {
    this.open();
    return new Promise((resolve) => {
      this.resolve = resolve;
    });
  }
  onOpen() {
    this.contentEl.empty();
    this.contentEl.createEl("h2", { text: "\u4FBF\u7B7E" });
    const titleRow = this.contentEl.createDiv({ cls: "yh-modal-row" });
    titleRow.createEl("label", { cls: "yh-modal-label", text: "\u6807\u7B7E" });
    const tagSelect = titleRow.createEl("select", { cls: "yh-modal-select" });
    const resolvedInitial = resolveAnnotationTag(this.tags, { tagId: this.initialTagId, title: this.initialTitle });
    const selectableTags = this.tags.filter((tag) => tag.enabled || tag.id === resolvedInitial?.id);
    for (const tag of selectableTags) {
      const suffix = tag.enabled ? "" : "\uFF08\u5DF2\u505C\u7528\uFF09";
      tagSelect.createEl("option", { text: `${tag.name}${suffix}`, attr: { value: tag.id } });
    }
    tagSelect.value = resolvedInitial?.id ?? selectableTags[0]?.id ?? "";
    const contentRow = this.contentEl.createDiv({ cls: "yh-modal-row" });
    contentRow.createEl("label", { cls: "yh-modal-label", text: "\u7B14\u8BB0" });
    const input = contentRow.createEl("textarea", {
      cls: "yh-modal-textarea",
      attr: { rows: "8", placeholder: "\u5199\u4E0B\u4F60\u7684\u60F3\u6CD5..." }
    });
    input.value = this.initialContent;
    const actions = this.contentEl.createDiv({ cls: "yh-modal-actions" });
    const cancel = actions.createEl("button", { text: "\u53D6\u6D88", cls: "yh-modal-cancel", attr: { type: "button" } });
    const save = actions.createEl("button", { text: "\u4FDD\u5B58", cls: "yh-modal-save", attr: { type: "button" } });
    const cancelValue = () => {
      if (cancel.disabled) return;
      this.value = null;
      this.close();
    };
    const saveValue = () => {
      if (save.disabled) return;
      const tag = this.tags.find((item) => item.id === tagSelect.value);
      if (!tag) {
        return;
      }
      const value = { tagId: tag.id, tagLabelSnapshot: tag.name, legacyTitle: legacyTitleForTag(tag.id), content: input.value.trim() };
      if (this.submitPdf) {
        save.disabled = cancel.disabled = input.readOnly = tagSelect.disabled = true;
        void this.submitPdf(value).then((saved) => {
          if (!this.contentEl.isConnected) return;
          if (saved) {
            this.value = value;
            this.close();
            return;
          }
          cancel.disabled = input.readOnly = false;
          cancel.setText("\u5173\u95ED");
          this.contentEl.createEl("p", { text: "\u672A\u786E\u8BA4\u4FDD\u5B58\u3002\u8BF7\u5148\u590D\u5236\u8349\u7A3F\uFF0C\u6838\u5BF9\u539F PDF \u540E\u91CD\u65B0\u9009\u62E9\u6587\u5B57\u3002", attr: { role: "alert" } });
          input.focus();
        });
        return;
      }
      this.value = value;
      this.close();
    };
    cancel.addEventListener("click", cancelValue);
    save.addEventListener("click", saveValue);
    input.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        saveValue();
      }
      if (event.key === "Escape") {
        event.preventDefault();
        cancelValue();
      }
    });
  }
  onClose() {
    this.resolve?.(this.value);
  }
};
