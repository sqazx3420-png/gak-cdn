// 셰이더 미리 굽기(12/25 체험판) — 고르는 화면이 떠 있는 동안, 게임이 켜지기 전부터
//   엔진은 셰이더 하나를 처음 쓸 때 안 쓰는 갈래까지 줄줄이 굽고(565개 중 그림에 쓰인 것은 225개) 하나 끝날 때마다 기다린다.
//   ① 시험에서 모은 표(pre.bin)의 225개를 같은 그림판(WebGL2)에 한꺼번에 맡긴다 — 기다리지 않는다(여러 개를 나란히 굽는 것은 브라우저가 한다)
//   ② 엔진이 같은 글의 셰이더를 만들면 맡겨 둔 것을 건네고, 표에 있으나 그림에 안 쓰이는 갈래는 정말 그릴 때까지 굽지 않는다
//   표에 없는 글이면 예전 그대로 그 자리에서 굽는다(그림은 어느 길이나 같다) · 끄기 ?nopre
window.gakPre = { hit: 0, lazy: 0, miss: 0, late: 0, sent: 0, n: 0, ms: 0, on: false };
window.gakPreStart = function (canvas) {
	var S = window.gakPre;
	if (/[?&]nopre/.test(location.search) || typeof DecompressionStream === 'undefined') return Promise.resolve();
	return fetch('pre.bin').then(function (r) {
		if (!r.ok) throw 0;
		return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
	}).then(function (D) {
		var gl = canvas.getContext('webgl2', D.attrs);
		if (!gl) return;
		// 엔진이 이 그림판을 집어 드는 순간(= 엔진 몸이 돌기 시작) · 그래픽이 메모리 때문에 끊기는 순간을 남긴다
		var gc = canvas.getContext.bind(canvas), said = 0;
		canvas.getContext = function () { if (!said) { said = 1; if (window.step) step('gl'); } return gc.apply(null, arguments); };
		canvas.addEventListener('webglcontextlost', function () { if (window.log) log('glost'); });
		var P = WebGL2RenderingContext.prototype, T = {}, cur = null, stop = false, links = 0;
		gl.getExtension('KHR_parallel_shader_compile');
		var o = {}, W = function (n, f) { o[n] = P[n]; gl[n] = f; };
		D.progs.forEach(function (r) { r.u = D.us[r.u]; r.b = D.us[r.b]; T[r.k] = r; });
		function hash(s) {      // 두 갈래 32비트 + 길이
			var a = 0x811c9dc5, b = 0x9e3779b9, n = s.length;
			for (var i = 0; i < n; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b + c, 0x5bd1e995) ^ (b >>> 15); }
			return n.toString(36) + '.' + (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
		}
		function keep(a) {      // 엔진은 (자리, 힙 전체, 시작, 길이) 꼴로 넘긴다 — 쓰는 토막만 옮겨 적는다
			var o = [];
			for (var i = 1; i < a.length; i++) {
				if (a[i] && a[i].buffer) { var st = a[i + 1] || 0, n = a[i + 2] || 0; o.push(n ? a[i].slice(st, st + n) : a[i].slice(st)); break; }
				o.push(a[i]);
			}
			return o;
		}
		function build(vs, fs, a, f) {
			var p = P.createProgram.call(gl), ss = [];
			[[35633, vs], [35632, fs]].forEach(function (q) {
				var s = P.createShader.call(gl, q[0]);
				P.shaderSource.call(gl, s, q[1]); P.compileShader.call(gl, s); P.attachShader.call(gl, p, s); ss.push(s);
			});
			a.forEach(function (q) { P.bindAttribLocation.call(gl, p, q[0], q[1]); });
			if (f) P.transformFeedbackVaryings.call(gl, p, f[0], f[1]);
			P.linkProgram.call(gl, p);
			ss.forEach(function (s) { P.deleteShader.call(gl, s); });
			return p;
		}
		// ── 맡기기 ──
		var Q = [], qi = 0;
		D.progs.forEach(function (r) { r.pre = []; if (r.v) Q.push(r); });
		D.progs.forEach(function (r) { for (var i = 1; r.v && i < (r.n || 1); i++) Q.push(r); });      // 같은 글을 여러 번 만드는 것은 그만큼
		S.n = Q.length; S.on = true;
		function text(ix) { var out = []; for (var i = 0; i < ix.length; i += 2) for (var j = 0; j < ix[i + 1]; j++) out.push(D.lines[ix[i] + j]); return out.join('\n'); }
		function feed() {
			var t = performance.now();
			while (qi < Q.length && !stop && performance.now() - t < (window.gakRush ? 7 : 3)) {      // 고르는 동안에는 한 번에 3ms 만 — 고르는 화면이 끊기지 않게
				var r = Q[qi++];
				if (r.taken > r.pre.length) { r.taken--; continue; }      // 엔진이 먼저 만들어 버렸다
				r.pre.push(build(text(r.v), text(r.f), r.a, r.tf)); S.sent++;
			}
			if (qi < Q.length && !stop) setTimeout(feed, window.gakRush ? 4 : 30);
			else S.ms = Math.round(performance.now());
		}
		feed();
		// ── 엔진이 보는 가짜 손잡이 ──
		function real(p) {
			if (p.real) return p.real;
			var r = p.rec, q = r && r.pre.shift();
			if (q && P.getProgramParameter.call(gl, q, 35714)) { p.real = q; S.hit++; }
			if (!p.real) { if (r) { S.late++; if (r.v) r.taken = (r.taken || 0) + 1; } p.real = build(p.sh[35633].s, p.sh[35632].s, p.a, p.tf); }
			P.useProgram.call(gl, p.real);
			(p.bb || []).forEach(function (b) { var i = P.getUniformBlockIndex.call(gl, p.real, b[0]); if (i !== 4294967295) P.uniformBlockBinding.call(gl, p.real, i, b[1]); });
			(p.pu || []).forEach(function (u) { var l = P.getUniformLocation.call(gl, p.real, u[1]); if (l) P[u[0]].apply(gl, [l].concat(u[2])); });
			p.bb = p.pu = null;
			if (cur && cur.real && cur !== p) P.useProgram.call(gl, cur.real);
			return p.real;
		}
		W('createShader', function (t) { return { t: t, s: '' }; });
		W('shaderSource', function (s, t) { s.s = t; s.h = null; });
		W('compileShader', function () {});
		W('getShaderParameter', function (s, k) { return k === 35713 ? true : k === 35663 ? s.t : false; });
		W('getShaderInfoLog', function () { return ''; });
		W('getShaderSource', function (s) { return s.s; });
		W('deleteShader', function () {});
		W('isShader', function (s) { return !!s; });
		W('createProgram', function () { return { sh: {}, a: [], tf: null, real: null, rec: null }; });
		W('attachShader', function (p, s) { p.sh[s.t] = s; });
		W('detachShader', function () {});
		W('bindAttribLocation', function (p, i, n) { p.a.push([i, n]); });
		W('transformFeedbackVaryings', function (p, v, m) { p.tf = [Array.from(v), m]; });
		W('linkProgram', function (p) {
			var v = p.sh[35633], f = p.sh[35632];
			v.h = v.h || hash(v.s); f.h = f.h || hash(f.s);
			p.rec = T[v.h + '|' + f.h + '|' + JSON.stringify([p.a, p.tf])] || null;
			links++;
			if (p.rec) { p.bb = []; p.pu = []; S.lazy++; }
			else { S.miss++; real(p); if (links === 24 && S.miss > 14) stop = true; }      // 이 기기의 셰이더 글이 표와 다르다 — 더 맡기지 않는다
		});
		W('getProgramParameter', function (p, k) {
			if (p.real || !p.rec) return P.getProgramParameter.call(gl, real(p), k);
			switch (k) { case 35714: case 35715: return true; case 35712: return false; case 35718: return p.rec.u.length; case 35382: return p.rec.b.length; case 35717: return 2; }
			return P.getProgramParameter.call(gl, real(p), k);
		});
		W('getProgramInfoLog', function (p) { return p.real ? P.getProgramInfoLog.call(gl, p.real) : ''; });
		W('getActiveUniform', function (p, i) { if (p.real) return P.getActiveUniform.call(gl, p.real, i); var u = p.rec.u[i]; return { name: u[0], size: u[1], type: u[2] }; });
		W('getUniformLocation', function (p, n) { return p.real ? P.getUniformLocation.call(gl, p.real, n) : { vp: p, n: n, l: undefined }; });
		W('getUniformBlockIndex', function (p, n) { if (p.real) return P.getUniformBlockIndex.call(gl, p.real, n); var i = p.rec.b.indexOf(n); return i < 0 ? 4294967295 : i; });
		W('uniformBlockBinding', function (p, i, b) { if (p.real) P.uniformBlockBinding.call(gl, p.real, p.rec ? P.getUniformBlockIndex.call(gl, p.real, p.rec.b[i]) : i, b); else p.bb.push([p.rec.b[i], b]); });
		['getAttribLocation', 'getActiveAttrib', 'validateProgram', 'getActiveUniforms', 'getUniformIndices', 'getActiveUniformBlockParameter', 'getActiveUniformBlockName', 'getTransformFeedbackVarying'].forEach(function (n) {
			W(n, function (p) { var a = Array.prototype.slice.call(arguments); a[0] = real(p); return P[n].apply(gl, a); });
		});
		W('deleteProgram', function (p) { if (p && p.real) P.deleteProgram.call(gl, p.real); });
		W('isProgram', function (p) { return !!p; });
		W('useProgram', function (p) { cur = p || null; if (!p) P.useProgram.call(gl, null); else if (p.real) P.useProgram.call(gl, p.real); });
		Object.getOwnPropertyNames(P).filter(function (n) { return /^uniform(\d|Matrix)/.test(n); }).forEach(function (n) {
			var f = P[n];
			W(n, function (l) {
				if (l && l.vp !== undefined) {
					if (!l.vp.real) { l.vp.pu.push([n, l.n, keep(arguments)]); return; }
					if (l.l === undefined) l.l = P.getUniformLocation.call(gl, l.vp.real, l.n);
					arguments[0] = l.l;
				}
				return f.apply(gl, arguments);
			});
		});
		['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'beginTransformFeedback'].forEach(function (n) {
			var f = P[n];
			W(n, function () { if (cur && !cur.real) { real(cur); P.useProgram.call(gl, cur.real); } return f.apply(gl, arguments); });
		});
	}).catch(function (e) { if (e) console.warn('pre', e); });
};
