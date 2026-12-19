const plt = {};
let $Precision = 0.0001;

plt.plotDefaults = { // default PlotSettings
  PlotRange: [0, 10.5], // (number = symmetric interval; [x1, x2] = explicit interval; ex: [0, x2] = one-sided plot)
  AspectRatio: 1.618,
  ScaleRatio: 1, // ratio of pixel values for axes units

  PlotOrigin: 0, // todo
  RangePivot: 0 // todo
};

plt._svgContainers = [SVGSVGElement, SVGGElement, SVGAElement, SVGSwitchElement, SVGClipPathElement, SVGMaskElement];

plt._parseAttribute = function(value) {
  function attr2json(attrstr) {
    return attrstr.replaceAll("'",'"');
    // todo? : unescape \f etc.
  }
  function lead0fix(attrstr) {
    return attrstr.replace(/(?<!\d)\.(\d+)/g, '0.$1');
  }

  if (typeof value !== "string") { // null, in particular
    return value;
  }
  if (!isNaN(value) && value.trim() !== "") {
    return Number(value);
  }
  if (value.includes("[")) {
    try {
        return JSON.parse(value);
    } catch {}
    try {
        return JSON.parse(lead0fix(value));
    } catch {}
    const norm = attr2json(value);
    try {
        return JSON.parse(norm);
    } catch {}
    try {
        return JSON.parse(lead0fix(norm));
    } catch {}
  };
  return attr2json(value);
}

plt._parsedAttribute = function(L, attr) {
  return this._parseAttribute(L.getAttribute(attr));
}

plt.getPlotSettings = function(plotL) {
  const plotSettings = {};

  for (const setting of Object.keys(plt.plotDefaults)) {
    plotSettings[setting] = plt._parseAttribute(plotL.getAttribute(setting)) || plt.plotDefaults[setting];
  }

  if (Array.isArray(plotSettings["PlotRange"]) && plotSettings["PlotRange"].length > 1) {
    plotSettings["Left"] = plotSettings["PlotRange"][0];  
    plotSettings["Right"] = plotSettings["PlotRange"][1];
  } else if (typeof plotSettings["PlotRange"] === "number" && !isNaN(plotSettings["PlotRange"])) {
    plotSettings["PlotRange"] = Math.abs(plotSettings["PlotRange"]);
    plotSettings["Left"] = -plotSettings["PlotRange"];
    plotSettings["Right"] = plotSettings["PlotRange"];
  } else {
    console.error("PlotRange format isn't recognized ", plotSettings["PlotRange"]);
  }
  plotSettings["Left"] = plotL.getAttribute("Left") || plotSettings["Left"];
  plotSettings["Right"] = plotL.getAttribute("Right") || plotSettings["Right"];
  plotSettings["Top"] = plotL.getAttribute("Top") || (plotSettings["Right"] / plotSettings["AspectRatio"] / plotSettings["ScaleRatio"]);
  plotSettings["Bottom"] = plotL.getAttribute("Bottom") || (plotSettings["Left"] / plotSettings["AspectRatio"] / plotSettings["ScaleRatio"]);

  return plotSettings;
}

plt._getMarkupAttributes = function(layer) {
  const attributes = {};

  attributes["Grid"] = layer.hasAttribute("Grid");

  attributes["AxisX"] = layer.hasAttribute("AxisX") || layer.hasAttribute("Axes");
  attributes["AxisY"] = layer.hasAttribute("AxisY") || layer.hasAttribute("Axes");

  attributes["ArrowheadBottom"] = layer.hasAttribute("ArrowheadBottom");
  attributes["ArrowheadLeft"] = layer.hasAttribute("ArrowheadLeft");
  attributes["ArrowheadTop"] = layer.hasAttribute("ArrowheadTop") || layer.hasAttribute("Arrowheads");
  attributes["ArrowheadRight"] = layer.hasAttribute("ArrowheadRight") || layer.hasAttribute("Arrowheads");
  
  attributes["Frame"] = layer.hasAttribute("Frame");

  function moreSpecial(attr, general) {
    const special = plt._parsedAttribute(layer, attr);
    if (special !== null) { // "" must be preserved
      return special;
    }
    return general;
  }

  attributes["Ticks"] = plt._parsedAttribute(layer, "Ticks");
  attributes["TicksX"] = moreSpecial("TicksX", attributes["Ticks"]);
  attributes["TicksY"] = moreSpecial("TicksY", attributes["Ticks"]);
  attributes["TicksBottom"] = moreSpecial("TicksBottom", attributes["TicksX"]);
  attributes["TicksLeft"] = moreSpecial("TicksLeft", attributes["TicksY"]);
  attributes["TicksTop"] = moreSpecial("TicksTop", attributes["TicksX"]);
  attributes["TicksRight"] = moreSpecial("TicksRight", attributes["TicksY"]);

  attributes["Subticks"] = plt._parsedAttribute(layer, "Subticks");
  attributes["SubticksX"] = moreSpecial("SubticksX", attributes["Subticks"]);
  attributes["SubticksY"] = moreSpecial("SubticksY", attributes["Subticks"]);
  attributes["SubticksBottom"] = moreSpecial("SubticksBottom", attributes["SubticksX"]);
  attributes["SubticksLeft"] = moreSpecial("SubticksLeft", attributes["SubticksY"]);
  attributes["SubticksTop"] = moreSpecial("SubticksTop", attributes["SubticksX"]);
  attributes["SubticksRight"] = moreSpecial("SubticksRight", attributes["SubticksY"]);

  /* Labels */
  attributes["AxesLabels"] = plt._parsedAttribute(layer, "AxesLabels");
  attributes["AxisLabelX"] = moreSpecial("AxisLabelX", attributes["AxesLabels"]?.[0]);
  attributes["AxisLabelY"] = moreSpecial("AxisLabelY", attributes["AxesLabels"]?.[1]);

  return attributes;
}

plt._addadddivmethod = function(parentL) { // todo: move to a closure (along with other private methods)
  return function(classList = "") {
    const childL = document.createElement("div");
    if (classList) {
      childL.classList.add(...classList.split(" ").filter(Boolean));
    }
    parentL.appendChild(childL);
    return childL;
  }
} 

// .add() method for all SVG container elements
{
  const SVGadd = function (childType, classList = "") {
    const childL = document.createElementNS("http://www.w3.org/2000/svg", childType);
    if (classList) {
      childL.classList.add(...classList.split(" "));
    }
    this.appendChild(childL);
    return childL;
  }
  plt._svgContainers.forEach(containerClass => containerClass.prototype.add = SVGadd);
}

document.querySelectorAll("div.Plot").forEach(plotL => {
  const plotSettings = plt.getPlotSettings(plotL);

  const RangeX = plotSettings["Right"] - plotSettings["Left"];
  const RangeY = plotSettings["Top"] - plotSettings["Bottom"];
  const Px = 100 / RangeX;;
  const Py = 100 / RangeY;
  
  /* Vector Layers */
  plotL.querySelectorAll("svg.Layer").forEach(layer => {
    layer.style.aspectRatio = plotSettings["AspectRatio"];
    layer.setAttribute("preserveAspectRatio", "none");

    // set viewboxes
    layer.setAttribute('viewBox', `${plotSettings["Left"]} ${plotSettings["Bottom"]} ${RangeX} ${RangeY}`);
  });

  /* Markup Layers */
  function addTick([axisL, tag, P], [start, tick], sub = false) {
    let pos, label;
    if (typeof tick === "number") {
      pos = tick; label = String(pos);
    } else { // custom tick
      pos = tick[0];
      label = tick[1];
    }
    const tickL = axisL.add(`Tick ${tag}`);
    if (sub) {
      tickL.classList.add("Sub");
    } else {
      tickL.add = plt._addadddivmethod(tickL);
      if (label) {
        tickL.add("Label").innerText = label;
      }
    }
    if ( Math.abs(pos - 0) < $Precision ) {
      tickL.classList.add("zero");
    } else if (pos - 0 < 0) {
      tickL.classList.add("negative");
    }
    tickL.style[start.toLowerCase()] = `${(pos - plotSettings[start]) * P}%`;
    return tickL;
  }
  function addTicks([axisL, tag, P], [start, end], [ticks, subticks]) {
    const subs = Math.round(subticks) || 1;
    const iStart = Math.floor((plotSettings[start] - 0) / ticks) * subs;
    const iEnd = Math.ceil((plotSettings[end] - 0) / ticks) * subs;
    for (let i = iStart; i <= iEnd; i++) {
      const pos = ticks * i / subs + 0;
      if (pos < plotSettings[start] || pos > plotSettings[end]) continue;
      addTick([axisL, tag, P], [start, pos], i % subs !== 0);
    }
  }

  plotL.querySelectorAll("div.Layer").forEach(layer => {

    /* general method for adding elements */
    layer.add = plt._addadddivmethod(layer);

    /* layer attributes  */
    const attrs = plt._getMarkupAttributes(layer);

    /* setting scale */
    layer.style.left = `${(0 - plotSettings["Left"]) * Px}%`;
    layer.style.bottom = `${(0 - plotSettings["Bottom"]) * Py}%`;
    layer.style.width = `${100 * Px}%`;
    layer.style.height = `${100 * Py}%`;

    /* Axes */
    if (attrs["AxisY"]) {
      const axisY = layer.add("Axis Y");
      axisY.add = plt._addadddivmethod(axisY);
      
      axisY.style.bottom = `${plotSettings["Bottom"]}%`;
      axisY.style.height = `${RangeY}%`;
      axisY.style.left = `${0}%`;

      /* Ticks */
      if (typeof attrs["TicksY"] === "number") {
        addTicks([axisY, "Y", Py], ["Bottom", "Top"], [attrs["TicksY"], attrs["SubticksY"]] );
      } else if (Array.isArray(attrs["TicksY"])) {
        attrs["TicksY"].forEach(tick => addTick([axisY, "Y", Py], ["Bottom", tick]));
      }

      /* Arrowheads */
      if (attrs["ArrowheadTop"]) {
        axisY.add("Arrowhead Y Top");
      }
      if (attrs["ArrowheadBottom"]) {
        axisY.add("Arrowhead Y Bottom");
      }

      /* Label */
      if (attrs["AxisLabelY"]) {
        axisY.add("Label Y").innerHTML = attrs["AxisLabelY"];
      }

    }

    if (attrs["AxisY"]) {
      const axisX = layer.add("Axis X");
      axisX.add = plt._addadddivmethod(axisX);

      axisX.style.left = `${plotSettings["Left"]}%`;
      axisX.style.width = `${RangeX}%`;
      axisX.style.bottom = `${0}%`;

      /* Ticks */
      if (typeof attrs["TicksX"] === "number") {
        addTicks([axisX, "X", Px], ["Left", "Right"], [attrs["TicksX"], attrs["SubticksX"]] );
      } else if (Array.isArray(attrs["TicksX"])) {
        attrs["TicksX"].forEach(tick => addTick([axisX, "X", Px], ["Left", tick]));
      }

      /* Arrowheads */
      if (attrs["ArrowheadRight"]) {
        axisX.add("Arrowhead X Right");
      }
      if (attrs["ArrowheadLeft"]) {
        axisX.add("Arrowhead X Left");
      }

       /* Label */
      if (attrs["AxisLabelX"]) {
        axisX.add("Label X").innerHTML = attrs["AxisLabelX"];
      }
    }

  });
  
});



/* DYNAMIC EVALUATION */

plt.controls = document.querySelectorAll("input[pltvar]");
plt.vars = {};
plt.dynamic = [];
plt.updateVars = function() {
  plt.controls.forEach(control => {
    plt.vars[control.getAttribute("pltvar")] = plt._parseAttribute(control.value);
  });
}

plt.update = function() {
  plt.updateVars();
  for (const updF of plt.dynamic) {
    updF(plt.vars); // todo: updF.toString() ... if contains changed value || switch to maninpulation observers
  }
}
plt.controls.forEach(control => {
  control.oninput = plt.update;
});



// -------------------------------------------------------

/* PLOTTING */
/* Utility */

// todo: loop option (drop last)
plt.Subdivide = function(range, segmN) {
  // todo : multiple range segments, (opt) subdivide each into different N
  const dx = (range[1] - range[0]) / segmN;
  let x = range[0];
  const pt = [];// todo preallocate required length
  for (let n = 0; n <= segmN; n++) {
    pt.push(x);
    x += dx;
  }
  return pt;
}

/* object methods */
{
  SVGPathElement.prototype.PathPlot = function (path) {
    this.setAttribute("d", path);
    return this;
  };
  SVGPathElement.prototype.LinePlot = function (f, xs) {
    this.setAttribute("d", plt.LinePath(f, xs));
    return this;
  };
  SVGPathElement.prototype.SplinePlot = function (f, df, xs) {
    this.setAttribute("d", plt.SplinePath(f, df, xs));
    return this;
  };
  SVGPathElement.prototype.ParametricLinePlot = function (f, ts) {
    this.setAttribute("d", plt.ParametricLinePath(f, ts));
    return this;
  };
  SVGPathElement.prototype.ParametricSplinePlot = function (f, df, ts) {
    this.setAttribute("d", plt.ParametricSplinePath(f, df, ts));
    return this;
  };
  SVGPathElement.prototype.ListLinePlot = function (xys) {
    this.setAttribute("d", plt.ListLinePath(xys));
    return this;
  };
  SVGPathElement.prototype.ListSplinePlot = function (xys, loop) {
    this.setAttribute("d", plt.ListSplinePath(xys, loop));
    return this;
  };
  // aliases
  SVGPathElement.prototype.Plot = SVGPathElement.prototype.LinePlot; 
  SVGPathElement.prototype.ParametricPlot = SVGPathElement.prototype.ParametricLinePlot;
  const PathPlot = function (path, classList = "") {
    const pathL = this.add("path", classList);
    return pathL.PathPlot(path);
  }
  const LinePlot = function (f, xs, classList = "") {
    const pathL = this.add("path", classList);
    return pathL.LinePlot(f, xs);
  }
  const SplinePlot = function (f, df, xs, classList = "") {
    if (arguments.length === 3 && typeof xs === "string") {
      classList = xs;
      xs = undefined; // df is xs
    }
    const pathL = this.add("path", classList);
    return pathL.SplinePlot(f, df, xs);
  }
  const ParametricLinePlot = function (f, ts, classList = "") {
    const pathL = this.add("path", classList);
    return pathL.ParametricLinePlot(f, ts);
  }
  const ParametricSplinePlot = function (f, df, ts, classList = "") {
    if (arguments.length === 3 && typeof ts === "string") {
      classList = ts;
      ts = undefined; // df is ts
    }
    const pathL = this.add("path", classList);
    return pathL.ParametricSplinePlot(f, df, ts);
  }
  const ListLinePlot = function (xys, classList = "") {
    const pathL = this.add("path", classList);
    return pathL.ListLinePlot(xys);
  }
  const ListSplinePlot = function (xys, loop, classList = "") {
    if (arguments.length === 2 && typeof loop === "string") {
      classList = loop;
      loop = undefined;
    }
    const pathL = this.add("path", classList);
    return pathL.ListSplinePlot(xys, loop);
  }
  plt._svgContainers.forEach(containerClass => {
    containerClass.prototype.PathPlot = PathPlot;
    containerClass.prototype.LinePlot = LinePlot;
    containerClass.prototype.SplinePlot = SplinePlot;
    containerClass.prototype.ParametricLinePlot = ParametricLinePlot;
    containerClass.prototype.ParametricSplinePlot = ParametricSplinePlot;
    containerClass.prototype.ListLinePlot = ListLinePlot;
    containerClass.prototype.ListSplinePlot = ListSplinePlot;
    // aliases
    containerClass.prototype.Plot = LinePlot;
    containerClass.prototype.ParametricPlot = ParametricLinePlot;
  });
}

/* Principal methods */
plt.List = function(f, xs) {
  return xs.map(x => [x, f(x)]);
}
plt.ParametricList = function(f, ts) {
  return ts.map(t => f(t));
}

plt.ListLinePath = function(xys) {
  // return "M" + xys.map(xy => xy.join(",")).join(" L");
  const dpts = new Array(xys.length);
  dpts[0] = `M${xys[0][0]},${xys[0][1]}`;
  dpts[1] = `L${xys[1][0]},${xys[1][1]}`;
  for (let i = 2; i < xys.length; i++) {
    dpts[i] = `${xys[i][0]},${xys[i][1]}`;
  }
  return dpts.join(" ");
}

plt.LinePath = function(f, xs) {
  // return "M" + xys.map(xy => `${xs[0]},${f(xs[0])}`).join(" L");
  const dpts = new Array(xs.length);
  dpts[0] = `M${xs[0]},${f(xs[0])}`;
  dpts[1] = `L${xs[1]},${f(xs[1])}`;
  for (let i = 2; i < xs.length; i++) {
    dpts[i] = `${xs[i]},${f(xs[i])}`;
  }
  return dpts.join(" ");
}

plt.SplinePath = function(f, df, xs) {
  if (xs === undefined) { // no derivative => use autosmoothing
    return plt.ListSplinePath(plt.List(f, df), false); // df is xs when called with 2 arguments
  }
  // explicit bezier tangents (higher accuracy, additional setup, risk of instability for oscillating functions)
  const dpts = new Array(xs.length);
  let F = f(xs[0]), dF = df(xs[0]), dx3 = (xs[1]-xs[0])/3, dx3prev;
  dpts[0] = `M${xs[0]},${F} C${xs[0]+dx3},${F+dF*dx3}`; // first anchor point + right handle
  for (let i = 1; i < xs.length - 1; i++) {
    dx3prev = dx3; F = f(xs[i]); dF = df(xs[i]); dx3 = (xs[i+1]-xs[i])/3; 
    dpts[i] = `${xs[i]-dx3prev},${F-dF*dx3prev} ${xs[i]},${F} ${xs[i]+dx3},${F+dF*dx3}`; // i-th anchor point + left and right handles
  }
  F = f(xs[xs.length-1]); dF = df(xs[xs.length-1]);
  dpts[xs.length-1] = `${xs[xs.length-1]-dx3},${F-dF*dx3} ${xs[xs.length-1]},${F}`; // last anchor point + left handle
  return dpts.join(" ");
}

plt.ParametricLinePath = function(f, ts) {
  // return "M" + ts.map(t => {let ft=f(t);`${ft[0]},${ft[1]}`).join(" L");
  const dpts = new Array(ts.length);
  let ft = f(ts[0]);
  dpts[0] = `M${ft[0]},${ft[1]}`;
  ft = f(ts[1]);
  dpts[1] = `L${ft[0]},${ft[1]}`;
  for (let i = 2; i < ts.length; i++) {
    ft = f(ts[i]);
    dpts[i] = `${ft[0]},${ft[1]}`;
  }
  return dpts.join(" ");
}

plt.ParametricSplinePath = function(f, df, ts) { 
  if (ts === undefined) { // no derivative => use autosmoothing
    return plt.ListSplinePath(plt.ParametricList(f, df)); // df = ts when called with 2 arguments | todo: loop?
  }
  const dpts = new Array(ts.length);
  let F = f(ts[0]), dF = df(ts[0]), dt3 = (ts[1]-ts[0])/3, dt3prev;
  dpts[0] = `M${F[0]},${F[1]} C${F[0]+dF[0]*dt3},${F[1]+dF[1]*dt3}`;
  for (let i = 1; i < ts.length - 1; i++) {
    dt3prev = dt3; F = f(ts[i]); dF = df(ts[i]); dt3 = (ts[i+1]-ts[i])/3;
    dpts[i] = `${F[0]-dF[0]*dt3prev},${F[1]-dF[1]*dt3prev} ${F[0]},${F[1]} ${F[0]+dF[0]*dt3},${F[1]+dF[1]*dt3}`;
  }
  F = f(ts[ts.length-1]); dF = df(ts[ts.length-1]);
  dpts[ts.length-1] = `${F[0]-dF[0]*dt3},${F[1]-dF[1]*dt3} ${F[0]},${F[1]}`;
  return dpts.join(" ");
}

plt._isLooping = function(rs) {
  for (let i = 0; i < rs[0].length; i++) {
    if (Math.abs(rs[0][i] - rs[rs.length - 1][i]) > $Precision) return false;
  }
  return true;
}

plt.ListSplinePath = function(xys, loop) {
  loop ??= plt._isLooping(xys);
  if (loop) return plt.LoopSplinePath(xys);

  const n = xys.length - 1; // number of bezier segments
  const n1 = n - 1;
  const c = new Array(n); // temp // todo: -> float32Array
  const dx = new Array(n), dy = new Array(n); // rhss (before solving) / sol points (after solving)

    /* LAE */
  // lhs matrix = (1 4 1)-tridiagonal, first row (2 1 0...), last row (...0 1 3.5)
  // rhs column:
  // First row (''=0 at the starting point)
  dx[0] = xys[0][0] + 2 * xys[1][0];
  dy[0] = xys[0][1] + 2 * xys[1][1];
  // Interior rows (second derivative continuity on intermediate xys)
  for (i = 1; i < n1; i++) {
    dx[i] = 4 * xys[i][0] + 2 * xys[i+1][0];
    dy[i] = 4 * xys[i][1] + 2 * xys[i+1][1];
  }
  // Last row (second derivative continuity at penultimate xy + ''=0 at the ending point)
  dx[n-1] = 4 * xys[n-1][0] + .5 * xys[n][0];
  dy[n-1] = 4 * xys[n-1][1] + .5 * xys[n][1];

    /* Solve using Thomas algorithm */
  // Forward pass
  c[0] = 0.5; // modified upper diagonal coefficient
  dx[0] *= c[0];
  dy[0] *= c[0];
  for (let i = 1; i < n; i++) {
    c[i] = 1 / ((i < n1 ? 4.0 : 3.5) - c[i-1]);
    dx[i] = (dx[i] - dx[i-1]) * c[i];
    dy[i] = (dy[i] - dy[i-1]) * c[i];
  }
  // intermediate lhs = (1 c[i])-twodiagonal

  // Back substitution
  for (let i = n - 2; i >= 0; i--) {
    const i1 = i + 1;
    dx[i] -= c[i] * dx[i1];
    dy[i] -= c[i] * dy[i1];
  }

  /* path */
  let path = `M ${xys[0].join(" ")}`;
  for (i = 0; i < n1; i++) {
    const i1 = i + 1;
    path += ` C ${dx[i]} ${dy[i]} ${2*xys[i1][0]-dx[i1]} ${2*xys[i1][1]-dy[i1]} ${xys[i1].join(" ")}`;
  }
  path += ` C ${dx[n1]} ${dy[n1]} ${.5*(xys[n][0]+dx[n1])} ${.5*(xys[n][1]+dy[n1])} ${xys[n].join(" ")}`;  // (''=0 condition)
  return path;
}

plt.FlatLoopSpline = function(xys, looping = null) { // -> flat array
  looping ??= plt._isLooping(xys);
  // disregard last point if looping
  const n = xys.length - (looping ? 1 : 0);
  const n1 = n - 1;
  const c = new Array(n); // temp
  const u = new Array(n); // cyclic perturbation vector
  const dx = new Array(n), dy = new Array(n); // rhss (before solving) / sol points (after solving)

    /* LAE */
  // lhs matrix = (1 4 1)-tridiagonal + 1 in the corners = 
  //   = -//- + first row (5 1 0...), last row (...0 1 5) + rank-1 perturbation =
  //   = M + u^T v (Sherman-Morrison decomposition, u = -1 0... 1, v = -u)
  // rhs column (second derivative continuity):
  for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n;
    dx[i] = 4 * xys[i][0] + 2 * xys[i1][0];
    dy[i] = 4 * xys[i][1] + 2 * xys[i1][1];
  }

    /* Find unperturbed solution (sol0) using Thomas algorithm */
  // Forward pass
  c[0] = 0.2; // modified upper diagonal coefficient
  dx[0] *= c[0];
  dy[0] *= c[0];
  u[0] = -c[0]; // calculating u' = M^-1 u by applying same transforms as to the rhs
  for (let i = 1; i < n; i++) {
    const i1 = i - 1;
    c[i] = 1 / ((i === n1 ? 5.0 : 4.0) - c[i1]);
    dx[i] = (dx[i] - dx[i1]) * c[i];
    dy[i] = (dy[i] - dy[i1]) * c[i];
    u[i] = ((i < n1 ? 0.0 : 1.0) - u[i1]) * c[i];
  }
  // intermediate lhs = (1 c[i])-twodiagonal

  // Back substitution
  for (let i = n - 2; i >= 0; i--) {
    const i1 = i + 1;
    dx[i] -= c[i] * dx[i1];
    dy[i] -= c[i] * dy[i1];
    u[i] -= c[i] * u[i1];
  }

  // Applying SM correction term
  // sol = sol0 - u' (v^T sol0) / (1 + v^T u') = sol0 - u' N_/D = sol0 - k_ u'
  const D = 1 + u[0] - u[n1]; // (v^T # = #[0] - #[n-1])
  const kx = (dx[0] - dx[n1]) / D;
  const ky = (dy[0] - dy[n1]) / D;
  for (let i = 0; i < n; i++) {
    dx[i] -= kx * u[i];
    dy[i] -= ky * u[i];
  }

  /* path */
  const ACpts = new Float32Array( 6*n+2 );
  let i = 0;
  const maxOff = 6*n;
  for (let off = 0; off < maxOff; off+=6) {
    ACpts[off] = xys[i][0];
    ACpts[off+1] = xys[i][1];
    ACpts[off+2] = dx[i];
    ACpts[off+3] = dy[i];
    i = (i + 1) % n;
    ACpts[off+4] = 2*xys[i][0]-dx[i];
    ACpts[off+5] = 2*xys[i][1]-dy[i];
  }
  ACpts[maxOff] = xys[i][0];
  ACpts[maxOff+1] = xys[i][1];
  return ACpts;
}

plt.SerializeFlatSpline = function(ACpts, closed = true) {
  const segments = new Array( 1 + ((ACpts.length - 2) / 6 | 0) );
  segments[0] = `M ${ACpts[0]} ${ACpts[1]} C`;
  let i = 1;
  for (let off = 7; off < ACpts.length; off+=6) {
    segments[i++] = `${ACpts[off-5]} ${ACpts[off-4]} ${ACpts[off-3]} ${ACpts[off-2]} ${ACpts[off-1]} ${ACpts[off]}`;
  }
  return closed ? segments.join(" ") + "z" : segments.join(" ");
}

plt.MeasureFlatSpline = function (ACpts) {
  // 7-point Gauss-Kronrod points + weights
  const T0 = 0.025446043828620737, W0 = 0.06474248308443485;
  const T1 = 0.12923440720030278,  W1 = 0.13985269574463834;
  const T2 = 0.2970774243113014,   W2 = 0.19091502525255947;
  const T3 = 0.5,                  W3 = 0.2089795918367347;
  const T4 = 0.7029225756886986,   W4 = 0.19091502525255947;
  const T5 = 0.8707655927996972,   W5 = 0.13985269574463834;
  const T6 = 0.9745539561713793,   W6 = 0.06474248308443485;
  const lengths = new Float64Array((ACpts.length - 2) / 6 | 0);

  let l = 0.0;
  let s = 0;
  const iMax = ACpts.length - 2;

  for (let i = 0; i < iMax; i += 6) {
    const x0 = ACpts[i],     y0 = ACpts[i + 1]; // A
    const x1 = ACpts[i + 2], y1 = ACpts[i + 3]; // C
    const x2 = ACpts[i + 4], y2 = ACpts[i + 5]; // C
    const x3 = ACpts[i + 6], y3 = ACpts[i + 7]; // A

    // Bezier derivative
    const ax = -x0 + 3 * (x1 - x2) + x3;
    const ay = -y0 + 3 * (y1 - y2) + y3;
    const bx = 2 * (x0 - 2 * x1 + x2);
    const by = 2 * (y0 - 2 * y1 + y2);
    const cx = x1 - x0;
    const cy = y1 - y0;

    // 7-point Horner method
    let dx = (ax * T0 + bx) * T0 + cx, dy = (ay * T0 + by) * T0 + cy;
    let dl = W0 * Math.sqrt(dx * dx + dy * dy);

    dx = (ax * T1 + bx) * T1 + cx; dy = (ay * T1 + by) * T1 + cy;
    dl += W1 * Math.sqrt(dx * dx + dy * dy);

    dx = (ax * T2 + bx) * T2 + cx; dy = (ay * T2 + by) * T2 + cy;
    dl += W2 * Math.sqrt(dx * dx + dy * dy);

    dx = (ax * T3 + bx) * T3 + cx; dy = (ay * T3 + by) * T3 + cy;
    dl += W3 * Math.sqrt(dx * dx + dy * dy);

    dx = (ax * T4 + bx) * T4 + cx; dy = (ay * T4 + by) * T4 + cy;
    dl += W4 * Math.sqrt(dx * dx + dy * dy);

    dx = (ax * T5 + bx) * T5 + cx; dy = (ay * T5 + by) * T5 + cy;
    dl += W5 * Math.sqrt(dx * dx + dy * dy);

    dx = (ax * T6 + bx) * T6 + cx; dy = (ay * T6 + by) * T6 + cy;
    dl += W6 * Math.sqrt(dx * dx + dy * dy);

    l += 3.0 * dl;
    lengths[s++] = l;
  }

  return lengths;
}

plt.FlatSplineKeyframes = function (ACpts) {
  const ls = plt.MeasureFlatSpline(ACpts);
  const keyframes = new Array(ls.length+1);
  const k = 100/ls[ls.length-1];
  keyframes[0] = `0%`;
  for (let i = 0; i < ls.length; i++) {
    keyframes[i+1] = `${k*ls[i]}%`;
  }
  return keyframes;
}

plt.LoopSplinePath = function(xys, looping = null) {
  looping ??= plt._isLooping(xys);
  // disregard last point if looping
  const n = xys.length - (looping ? 1 : 0);
  const n1 = n - 1;
  const c = new Array(n); // temp
  const u = new Array(n); // cyclic perturbation vector
  const dx = new Array(n), dy = new Array(n); // rhss (before solving) / sol points (after solving)

    /* LAE */
  // lhs matrix = (1 4 1)-tridiagonal + 1 in the corners = 
  //   = -//- + first row (5 1 0...), last row (...0 1 5) + rank-1 perturbation =
  //   = M + u^T v (Sherman-Morrison decomposition, u = -1 0... 1, v = -u)
  // rhs column (second derivative continuity):
  for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n;
    dx[i] = 4 * xys[i][0] + 2 * xys[i1][0];
    dy[i] = 4 * xys[i][1] + 2 * xys[i1][1];
  }

    /* Find unperturbed solution (sol0) using Thomas algorithm */
  // Forward pass
  c[0] = 0.2; // modified upper diagonal coefficient
  dx[0] *= c[0];
  dy[0] *= c[0];
  u[0] = -c[0]; // calculating u' = M^-1 u by applying same transforms as to the rhs
  for (let i = 1; i < n; i++) {
    const i1 = i - 1;
    c[i] = 1 / ((i === n1 ? 5.0 : 4.0) - c[i1]);
    dx[i] = (dx[i] - dx[i1]) * c[i];
    dy[i] = (dy[i] - dy[i1]) * c[i];
    u[i] = ((i < n1 ? 0.0 : 1.0) - u[i1]) * c[i];
  }
  // intermediate lhs = (1 c[i])-twodiagonal

  // Back substitution
  for (let i = n - 2; i >= 0; i--) {
    const i1 = i + 1;
    dx[i] -= c[i] * dx[i1];
    dy[i] -= c[i] * dy[i1];
    u[i] -= c[i] * u[i1];
  }

  // Applying SM correction term
  // sol = sol0 - u' (v^T sol0) / (1 + v^T u') = sol0 - u' N_/D = sol0 - k_ u'
  const D = 1 + u[0] - u[n1]; // (v^T # = #[0] - #[n-1])
  const kx = (dx[0] - dx[n1]) / D;
  const ky = (dy[0] - dy[n1]) / D;
  for (let i = 0; i < n; i++) {
    dx[i] -= kx * u[i];
    dy[i] -= ky * u[i];
  }

  /* path */
  let path = `M ${xys[0].join(" ")}`;
  for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n;
    path += ` C ${dx[i]} ${dy[i]} ${2*xys[i1][0]-dx[i1]} ${2*xys[i1][1]-dy[i1]} ${xys[i1].join(" ")}`;
  }
  return path + "z";
}

plt.ListPlot = function(markupLayer, markers, classList = "") {
  //todo: calling on a non-group container creates a marker group and returns it
  // calling on a group works with markers there; hidden if the current number is less than total, cleanup on export
  if (typeof markers[0] === "number") { // solo marker
    markers = [markers];
  }
  return markers.map(([x, y]) => {
    const marker = markupLayer.add("PlotMarker " + classList);
    marker.style.left = `${x}%`;
    marker.style.bottom = `${y}%`;
    return marker;
  });

      // todo: path/line versions (when applied to svg layer)
      // markerL.setAttribute("d", `M ${x} ${Math.cos(x)} Z`);
      // markerL.setAttribute("x1", x);
      // markerL.setAttribute("x2", x + $Precision);
      // markerL.setAttribute("y1", x/k + t);
      // markerL.setAttribute("y2", x/k + t);

}

// aliases
plt.ParametricPath = plt.ParametricLinePath;
// legacy
plt.LinearPlot = plt.LinePath;
plt.BezierPlot = plt.SplinePath;
plt.LinearParametric = plt.ParametricLinePath;
plt.BezierParametric = plt.ParametricSplinePath;
plt.LinearListPlot = plt.ListLinePath;
plt.BezierListPlot = plt.ListSplinePath;
plt.BezierLoopPlot = plt.LoopSplinePath;


/* NUMERICAL SOLVERS */

plt.FindRoot = function(f, df, x0, iter, damp = 1) { // Newton-Raphson
  for (let i = 0; i < iter; i++) {
    x0 -= damp * f(x0) / df(x0);
  }
  return([x0, f(x0)]);
}

plt.LocateRoot = function(f, [a, b], Imax = Infinity) { // Brent-Dekker
  // init
  var fa = f(a), fb = f(b);
  if (fa*fb >= 0) {
    return fa === 0 ? a : undefined;
  }
  const swap = () => {if (Math.abs(fa) < Math.abs(fb)) {
    [a, b] = [b, a];
    [fa, fb] = [fb, fa];
  }};
  swap();
  var c = a, fc = fa, s, fs, c_old = c;
  var m = true; // bisection flag

  for (i = 0; Math.abs(b - a) > $Precision && Math.abs(fb) > 0 && i < Imax ; i++) {
    const ifafb = 1 / (fa-fb);
    if (fa !== fc && fb !== fc) { // IQI step
      const ifafc = 1 / (fa-fc), ifbfc = 1 / (fb-fc);
      s = a*fb*fc*ifafb*ifafc - b*fa*fc*ifafb*ifbfc + c*fa*fb*ifafc*ifbfc;
    } else { // secant step
      s = b - fb * (b-a) * ifafb;
    }
    const Asb = 2*Math.abs(s-b), Abc = Math.abs(b-c), Aco = Math.abs(c-c_old);
    const δ = 2 * Number.EPSILON * Math.abs(b) + $Precision;
    if ((s - b) * (4*s - 3*a - b) >= 0 || // s ∉ [(3a+b)/4, b]
      (m && Asb >= Abc) || (!m && Asb >= Aco) ||
      (m && Abc < δ) || (!m && Aco < δ) ) {
        s = (a+b) / 2; // bisection step
        m = true;
    } else {
      m = false;
    }

    fs = f(s);

    c_old = c;
    c = b;
    if (fa * fs < 0) {
      b = s;
      fb = fs;
    } else {
      a = s;
      fa = fs;
    }
    swap();
  }
  return b;
}

plt.NSolve = function(f, x0s, Imax = Infinity) {
  const sol = [];
  var x;
  for (let i = 1; i < x0s.length; i++) {
    x = plt.LocateRoot(f, [x0s[i-1], x0s[i]], Imax);
    if (x !== undefined) {
      sol.push(x);
    }
  }
  return(sol);
}

plt.NRSolve = function(f, df, x0s, iter, damp = 1) {
  const sol = x0s.map(x0 => plt.FindRoot(f, df, x0, iter, damp))
                 .filter(([x, f]) => (Math.abs(f) < 10*$Precision))
                 .map(([x, f]) => x);
  return(sol);
}

plt._NVectorAdd = function(N) {
  return function vadd(v1, v2) {
    const res = [];
    for (i = 0; i < N; i++) {
      res.push(v1[i]+v2[i]);
    }
    return res;
  }
}
plt._NVectorMult = function(N) {
  return function vmult(k, v) {
    const res = [];
    for (i = 0; i < N; i++) {
      res.push(k*v[i]);
    }
    return res;
  }
}

plt.NDSolve = function(rhs, x0, ts, method = "rk4") {
  var x = x0; 
  const sol = [[ts[0], x]];
  if (typeof x0 === "number") { /* 1D */
    for (let i = 1; i < ts.length; i++) {
      const dt = ts[i] - ts[i-1];
      const k1dt = rhs(ts[i-1]   , x) *dt;
      const k2dt = rhs(ts[i]-dt/2, x + .5*k1dt) *dt;
      const k3dt = rhs(ts[i]-dt/2, x + .5*k2dt) *dt;
      const k4dt = rhs(ts[i]     , x + k3dt) *dt;
      x += (k1dt + 2*k2dt + 2*k3dt + k4dt)/6;
      sol.push([ts[i], x]);
    }
  } else { /* ND */
    const N = x0.length;
    const vadd = plt._NVectorAdd(N);
    const vmult = plt._NVectorMult(N);
    for (let i = 1; i < ts.length; i++) {
      const dt = ts[i] - ts[i-1];
      const k1dt = vmult(dt, rhs(ts[i-1]   , x));
      const k2dt = vmult(dt, rhs(ts[i]-dt/2, vadd(x, vmult(.5, k1dt))));
      const k3dt = vmult(dt, rhs(ts[i]-dt/2, vadd(x, vmult(.5, k2dt))));
      const k4dt = vmult(dt, rhs(ts[i]     , vadd(x, k3dt)));
      x = vadd(x, vmult(1/6, vadd(vadd(k1dt, vmult(2, k2dt)), vadd(vmult(2, k3dt), k4dt))));
      sol.push([ts[i], x]);
    }    
  }
  return(sol);    
}

// -------------------------------------------------------

/* utility */
plt.unwrap = function(obj) { 
  Object.getOwnPropertyNames(obj)
    .filter(key => typeof obj[key] === "function") /* todo? properties (PI/plt) too? */
    .forEach(key => window[key] = obj[key]); /* todo? -> unwrap into local scope */
}

/* Embedding */

plt._embedHeight = function () {
  parent.postMessage({
    type: 'embed-height',
    height: document.body.scrollHeight
  }, '*');
}
window.addEventListener('load', plt._embedHeight);
window.addEventListener('resize', plt._embedHeight);


//  Object.freeze(plt); // (todo) + set enuberable/writable/configurable to ...