// Sổ Tay MThanglee – báo phiếu mới qua email. Tạo tự động bởi web/scripts/build-apps-script.mjs, đừng sửa tay.
var SoTay = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// src/domain/types.ts
	const KINDS = [
		"Cưới",
		"Đính hôn",
		"Tiệc báo hỷ",
		"Hôn phối"
	];
	const coupleName = (w) => [w.bride, w.groom].map((s) => (s || "").trim()).filter(Boolean).join(" & ") || "Chưa có tên";
	// src/domain/ceremony.ts
	const ALL = [
		{
			k: "kind",
			l: "Loại lễ",
			type: "select",
			opts: [...KINDS]
		},
		{
			k: "date",
			l: "Ngày tổ chức",
			req: true,
			type: "date"
		},
		{ sec: "Cô dâu & chú rể" },
		{
			k: "bride",
			l: "Tên cô dâu",
			req: true,
			ph: "vd: Nguyễn Thị A"
		},
		{
			k: "groom",
			l: "Tên chú rể",
			req: true,
			ph: "vd: Trần Văn B"
		},
		{
			k: "phoneBride",
			l: "Số điện thoại cô dâu",
			type: "tel"
		},
		{
			k: "phoneGroom",
			l: "Số điện thoại chú rể",
			req: true,
			type: "tel"
		},
		{
			k: "tFamChurch",
			l: "Giờ cô dâu và gia đình cần có mặt tại nhà thờ",
			type: "time",
			derived: true,
			from: "tMass",
			minus: 90,
			onlyFor: ["Hôn phối"],
			hint: "Ekip tự tính: trước giờ cử hành thánh lễ 1 tiếng 30 phút, để chụp ảnh"
		},
		{
			k: "tCrewChurch",
			l: "Giờ ekip có mặt tại nhà thờ",
			type: "time",
			derived: true,
			from: "tMass",
			minus: 105,
			onlyFor: ["Hôn phối"],
			hint: "Ekip tự tính: trước giờ cử hành thánh lễ 1 tiếng 45 phút"
		},
		{
			sec: "Nhà thờ",
			onlyFor: ["Hôn phối"]
		},
		{
			k: "addrChurch",
			l: "Tên và địa chỉ nhà thờ / giáo xứ",
			req: true,
			full: true,
			hint: "Nếu khó tìm, dán link Google Maps",
			onlyFor: ["Hôn phối"]
		},
		{
			k: "tMass",
			l: "Giờ cử hành thánh lễ hôn phối",
			type: "time",
			onlyFor: ["Hôn phối"]
		},
		{
			sec: "Nhà gái",
			hideFor: ["Tiệc báo hỷ", "Hôn phối"]
		},
		{
			k: "addrBride",
			l: "Địa chỉ nhà gái",
			full: true,
			hint: "Nếu khó tìm, dán link Google Maps",
			hideFor: ["Tiệc báo hỷ", "Hôn phối"]
		},
		{
			k: "tMakeup",
			l: "Giờ makeup (trang điểm)",
			type: "time",
			hideFor: ["Tiệc báo hỷ", "Hôn phối"]
		},
		{
			k: "tMakeupDone",
			l: "Giờ cô dâu cần makeup xong",
			type: "time",
			derived: true,
			from: "tArrive",
			hideFor: ["Tiệc báo hỷ", "Hôn phối"],
			hint: "Ekip tự tính: trước giờ nhà trai trình lễ 1 tiếng 30 phút, để ekip có mặt và bắt đầu chụp",
			per: { "Đính hôn": {
				minus: 60,
				hint: "Ekip tự tính: trước giờ nhà trai trình lễ 1 tiếng, để ekip có mặt và bắt đầu chụp"
			} }
		},
		{
			k: "tCrewBride",
			l: "Giờ ekip có mặt ở nhà gái",
			type: "time",
			derived: true,
			from: "tArrive",
			minus: 105,
			hideFor: ["Tiệc báo hỷ", "Hôn phối"],
			hint: "Ekip tự tính: trước giờ cô dâu makeup xong 15 phút",
			per: { "Đính hôn": { minus: 75 } }
		},
		{
			sec: "Nhà trai",
			hideFor: ["Tiệc báo hỷ", "Hôn phối"]
		},
		{
			k: "addrGroom",
			l: "Địa chỉ nhà trai",
			req: true,
			full: true,
			hint: "Nếu khó tìm, dán link Google Maps",
			hideFor: ["Tiệc báo hỷ", "Hôn phối"]
		},
		{
			k: "tDepart",
			l: "Giờ nhà trai xuất phát đến nhà gái",
			type: "time",
			hideFor: ["Tiệc báo hỷ", "Hôn phối"]
		},
		{
			k: "tCrewGroom",
			l: "Giờ ekip có mặt ở nhà trai",
			type: "time",
			derived: true,
			from: "tDepart",
			hideFor: ["Tiệc báo hỷ", "Hôn phối"],
			hint: "Ekip tự tính: trước giờ nhà trai xuất phát 1 tiếng 30 phút",
			per: { "Đính hôn": {
				minus: 60,
				hint: "Ekip tự tính: trước giờ nhà trai xuất phát 1 tiếng"
			} }
		},
		{
			k: "tArrive",
			l: "Giờ nhà trai có mặt tại nhà gái & trình lễ",
			type: "time",
			hideFor: ["Tiệc báo hỷ", "Hôn phối"]
		},
		{
			k: "tRuoc",
			l: "Giờ rước dâu từ nhà gái về nhà trai",
			type: "time",
			hideFor: [
				"Đính hôn",
				"Tiệc báo hỷ",
				"Hôn phối"
			]
		},
		{
			sec: "Nhà hàng",
			hideFor: ["Đính hôn", "Hôn phối"]
		},
		{
			k: "addrRest",
			l: "Địa chỉ nhà hàng",
			full: true,
			hint: "Tên nhà hàng / sảnh, hoặc link Google Maps",
			hideFor: ["Đính hôn", "Hôn phối"],
			reqFor: ["Tiệc báo hỷ"]
		},
		{
			k: "tWelcome",
			l: "Giờ đón khách tại nhà hàng",
			type: "time",
			hideFor: ["Đính hôn", "Hôn phối"]
		},
		{
			k: "tParty",
			l: "Giờ đãi tiệc tại nhà hàng",
			type: "time",
			hideFor: ["Đính hôn", "Hôn phối"]
		},
		{
			k: "tMakeupDone",
			l: "Giờ cô dâu cần makeup xong",
			type: "time",
			derived: true,
			from: "tWelcome",
			hideFor: [
				"Cưới",
				"Đính hôn",
				"Hôn phối"
			],
			hint: "Ekip tự tính: trước giờ đón khách 1 tiếng 30 phút, để ekip có mặt và bắt đầu chụp"
		}
	];
	/** Form fields (with section headers) for a ceremony kind. */
	function fieldsFor(kind) {
		return ALL.filter((f) => !f.hideFor?.includes(kind) && (!f.onlyFor || f.onlyFor.includes(kind))).map(({ hideFor, onlyFor, reqFor, per, ...f }) => ({
			...f,
			...reqFor?.includes(kind) ? { req: true } : {},
			...per?.[kind] || {}
		}));
	}
	const TIME_KEYS = [
		"tMakeup",
		"tDepart",
		"tArrive",
		"tRuoc",
		"tWelcome",
		"tParty",
		"tMass"
	];
	ALL.filter((f) => f.k && !f.derived).map((f) => f.k);
	// src/domain/vn-date.ts
	const fmt = new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Ho_Chi_Minh",
		year: "numeric",
		month: "2-digit",
		day: "2-digit"
	});
	const DAY = 864e5;
	/** Today's date in Vietnam as YYYY-MM-DD, whatever the device time zone. */
	const todayVN = (now = /* @__PURE__ */ new Date()) => fmt.format(now);
	const utc = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
	/** Calendar days from Vietnam-today to `date` (negative if past). */
	const daysUntil = (date, now = /* @__PURE__ */ new Date()) => Math.round((utc(date) - utc(todayVN(now))) / DAY);
	const addDays = (date, n) => new Date(utc(date) + n * DAY).toISOString().slice(0, 10);
	const dmy = (date) => date ? `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}` : "";
	const WD_LONG = [
		"Chủ nhật",
		"Thứ Hai",
		"Thứ Ba",
		"Thứ Tư",
		"Thứ Năm",
		"Thứ Sáu",
		"Thứ Bảy"
	];
	/** "Thứ Ba, 17/11/2026": shown under date boxes, since browsers may display them as mm/dd. */
	const dateLong = (date) => date ? `${WD_LONG[new Date(utc(date)).getUTCDay()]}, ${dmy(date)}` : "";
	/** Epoch ms of a Vietnam wall-clock time. */
	const vnTime = (date, hhmm = "00:00") => (/* @__PURE__ */ new Date(`${date}T${hhmm}:00+07:00`)).getTime();
	// src/domain/notify.ts
	const APP_URL = "https://sotay.mthangleestudio.com/";
	/** Plain-text email about a client's form, or null when it has no answers. */
	function buildEmail(inv) {
		const a = inv.answers || {};
		if (!Object.values(a).some((v) => (v || "").trim())) return null;
		const kind = KINDS.includes(a.kind) ? a.kind : KINDS.includes(inv.kind) ? inv.kind : "Cưới";
		const update = !!inv.appliedAt;
		const subject = `${update ? "Khách bổ sung phiếu" : "Phiếu mới"}: ${coupleName({
			bride: a.bride || "",
			groom: a.groom || ""
		})} – ${kind} ${a.date ? dmy(a.date) : ""}`.trim();
		const fields = fieldsFor(kind).filter((f) => f.k && !f.derived && f.k !== "kind");
		const lines = fields.filter((f) => (a[f.k] || "").trim()).map((f) => `${f.l}: ${f.k === "date" ? dmy(a[f.k]) : a[f.k].trim()}`);
		if ((a.note || "").trim()) lines.push(`Ghi chú thêm: ${a.note.trim()}`);
		const missing = fields.filter((f) => !(a[f.k] || "").trim()).map((f) => f.l);
		return {
			subject,
			body: [
				update ? "Khách vừa bổ sung phiếu thông tin." : "Khách vừa gửi phiếu thông tin.",
				"",
				`Loại lễ: ${kind}`,
				...lines,
				...missing.length ? ["", `Chưa có: ${missing.join(", ")}`] : [],
				"",
				`Mở Sổ Tay để đưa vào hồ sơ: ${APP_URL}`
			].join("\n")
		};
	}
	// src/domain/invite.ts
	const TEXT_KEYS = [
		"bride",
		"groom",
		"phoneBride",
		"phoneGroom",
		"date",
		"addrBride",
		"addrGroom",
		"addrRest",
		"addrChurch"
	];
	/** Stable signature of a set of answers (key order doesn't matter). */
	function answersSig(a) {
		const s = JSON.stringify(Object.keys(a || {}).sort().map((k) => [k, (a || {})[k]]));
		let h1 = 5381, h2 = 52711;
		for (let i = 0; i < s.length; i++) {
			const c = s.charCodeAt(i);
			h1 = (h1 * 33 ^ c) >>> 0;
			h2 = h2 * 31 + c >>> 0;
		}
		return h1.toString(36) + h2.toString(36);
	}
	[...TEXT_KEYS, ...TIME_KEYS];
	// src/domain/deliver.ts
	const APP = "https://sotay.mthangleestudio.com/";
	const clamp = (n, d) => Math.max(1, Math.min(90, Math.round(typeof n === "number" && isFinite(n) ? n : d)));
	/** Contract defaults: photos 10 days after the ceremony, video 25 (the later end of 20–25), remind 2 days before. */
	const deliverCfg = (o = {}) => ({
		photoDays: clamp(o.deliverPhotoDays, 10),
		videoDays: clamp(o.deliverVideoDays, 25),
		remindDays: Math.min(28, clamp(o.deliverRemindDays, 2)),
		since: o.deliverSince
	});
	const dayGap = (from, to) => daysUntil(to, new Date(vnTime(from, "12:00")));
	function deadlines(w, cfg, today) {
		if (!w.date) return [];
		const one = (kind, days) => {
			const due = addDays(w.date, days), at = w[kind]?.deliveredAt;
			return {
				kind,
				due,
				left: dayGap(today, due),
				...at ? { delivered: at } : {}
			};
		};
		return w.hasVideo ? [one("photo", cfg.photoDays), one("video", cfg.videoDays)] : [one("photo", cfg.photoDays)];
	}
	/** Whether a deadline is still followed: not delivered, from the start day on, at most LATE_MAX days late. */
	const tracked = (d, today, since) => !!since && !d.delivered && d.due >= since && d.due >= addDays(today, -30);
	function reminderFor(due, today, remindDays) {
		const left = dayGap(today, due);
		return left === remindDays ? "before" : left === 0 ? "today" : left < 0 ? "late" : null;
	}
	const p2 = (n) => String(n).padStart(2, "0");
	const leftText = (d) => {
		if (d.delivered) {
			const t = new Date(d.delivered);
			return `Đã giao ${p2(t.getDate())}/${p2(t.getMonth() + 1)}`;
		}
		return d.left > 0 ? `còn ${d.left} ngày` : d.left === 0 ? "hạn hôm nay" : `trễ ${-d.left} ngày`;
	};
	const what = (k) => k === "photo" ? "ảnh" : "video";
	const whoLabel = (k) => k === "photo" ? "Người chỉnh ảnh" : "Người dựng video";
	/** Internal reminder to the owner and the assigned editor. */
	/** `greet`: whom the mail greets; '' when the assignee doesn't receive it (then it greets the owner). */
	function deliverMail(w, kind, due, today, assignee, greet = assignee) {
		const name = coupleName(w), left = dayGap(today, due), k = what(kind);
		const subject = left > 0 ? `Còn ${left} ngày giao ${k} – ${name} (hạn ${due.slice(8, 10)}/${due.slice(5, 7)})` : left === 0 ? `Hôm nay hạn giao ${k} – ${name}` : `Trễ ${-left} ngày giao ${k} – ${name}`;
		const lead = left > 0 ? `Còn ${left} ngày tới hạn giao ${k} cho ${name}.` : left === 0 ? `Hôm nay là hạn giao ${k} cho ${name}.` : `Đã trễ ${-left} ngày so với hạn giao ${k} cho ${name}.`;
		return {
			subject,
			body: [
				`Chào ${greet || "anh"},`,
				"",
				lead,
				`- Lễ: ${w.kind}, ${dateLong(w.date)}`,
				`- Hạn giao ${k}: ${dateLong(due)}`,
				`- ${whoLabel(kind)}: ${assignee || "chưa chia"}`,
				"",
				"Giao xong nhớ báo để MThanglee Studio đánh dấu \"Đã giao\" trên Sổ Tay nhé.",
				`Mở Sổ Tay: ${APP}`,
				"",
				"MThanglee Studio"
			].join("\n")
		};
	}
	const deliverEvent = (w, kind, due) => ({
		title: `Hạn giao ${what(kind)} – ${coupleName(w)}`,
		description: `Lễ ${w.kind} ${dmy(w.date)} · Mở Sổ Tay: ${APP}`,
		date: due
	});
	const job = (k) => k === "photo" ? "chỉnh ảnh" : "dựng video";
	const dm2 = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
	/** One mail telling an editor which sets were just given to them. */
	function assignMail(name, items, today, remindDays) {
		const one = items.length === 1 ? items[0] : null;
		return {
			subject: one ? `Giao việc: ${job(one.kind)} – ${coupleName(one.w)} (hạn ${dm2(one.due)})` : `MThanglee Studio giao việc: ${items.length} bộ cần giao`,
			body: [
				`Chào ${name},`,
				"",
				"MThanglee Studio vừa giao cho bạn:",
				...items.map((x) => {
					const j = job(x.kind);
					return `- ${j[0].toUpperCase() + j.slice(1)} – ${coupleName(x.w)} (${x.w.kind} ${dmy(x.w.date)}): hạn ${dm2(x.due)}, ${leftText({ left: dayGap(today, x.due) })}`;
				}),
				"",
				`Sổ Tay sẽ gửi mail nhắc bạn trước hạn ${remindDays} ngày, đúng ngày hạn và mỗi sáng nếu trễ.`,
				`Mở Sổ Tay: ${APP}`,
				"",
				"MThanglee Studio"
			].join("\n")
		};
	}
	[
		["Chỉnh sửa ảnh đính hôn phóng sự – 2 máy", 4e5],
		["Chỉnh sửa ảnh đính hôn truyền thống", 25e4],
		["Chỉnh sửa ảnh cưới phóng sự cơ bản – 2 máy", 6e5],
		["Chỉnh sửa ảnh cưới phóng sự cơ bản – 3 máy", 8e5],
		["Chỉnh sửa ảnh tiệc báo hỷ phóng sự", 4e5],
		["Chỉnh sửa ảnh tiệc báo hỷ truyền thống", 25e4],
		["Chỉnh sửa ảnh hôn phối phóng sự", 4e5],
		["Chỉnh sửa ảnh outdoor cơ bản – 2 máy", 6e5],
		["Chỉnh sửa ảnh outdoor cơ bản – 3 máy", 9e5]
	].map(([name, price], i) => ({
		id: `i${i + 1}`,
		name,
		price
	}));
	const money = (n) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}đ`;
	const monthOf = (date) => date.slice(0, 7);
	const ddmm = (date) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
	/** One row per person for the month, highest total first; names come from the current list (renames apply). */
	function monthTotals(entries, month, cfg) {
		const rows = /* @__PURE__ */ new Map();
		for (const x of entries) {
			if (monthOf(x.date) !== month) continue;
			const r = rows.get(x.personId) ?? {
				personId: x.personId,
				name: cfg.people.find((p) => p.id === x.personId)?.name || x.person,
				count: 0,
				total: 0,
				entries: []
			};
			r.count++;
			r.total += x.price;
			r.entries.push(x);
			rows.set(x.personId, r);
		}
		for (const r of rows.values()) r.entries.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
		return [...rows.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "vi"));
	}
	/** Whether the month was marked paid for this person, and how many sets were logged after that. */
	function paidState(row, month, cfg) {
		const at = cfg.paid?.[month]?.[row.personId];
		return at ? {
			paid: true,
			at,
			after: row.entries.filter((x) => x.createdAt > at).length
		} : { paid: false };
	}
	const MAIL_END = "MThanglee Studio";
	const lineOf = (x) => `- ${ddmm(x.date)} ${x.item}${x.weddingName ? ` (${x.weddingName})` : ""}: ${money(x.price)}`;
	const monthLabel = (month) => {
		const [y, m] = month.split("-");
		return `${m}/${y}`;
	};
	/** Mail to the editor when a set is logged for them (row = their month so far, including this set). */
	function entryMail(x, row) {
		return {
			subject: `Chấm công ${ddmm(x.date)}: ${x.item} – ${money(x.price)}`,
			body: [
				`Chào ${row.name},`,
				"",
				"MThanglee Studio vừa ghi công cho bạn:",
				lineOf(x),
				"",
				`Tháng ${monthLabel(monthOf(x.date))} tới giờ: ${row.count} bộ – ${money(row.total)}.`,
				"Có gì chưa đúng bạn trả lời mail này cho MThanglee Studio nhé.",
				"",
				MAIL_END
			].join("\n")
		};
	}
	/** Mail to the editor when the owner marks their month paid. */
	function paidMail(row, month) {
		return {
			subject: `Đã thanh toán công tháng ${monthLabel(month)} – ${money(row.total)}`,
			body: [
				`Chào ${row.name},`,
				"",
				`MThanglee Studio đã thanh toán công tháng ${monthLabel(month)} cho bạn: ${row.count} bộ – ${money(row.total)}.`,
				"",
				"Chi tiết:",
				...row.entries.map(lineOf),
				"",
				"Cảm ơn bạn nhiều!",
				MAIL_END
			].join("\n")
		};
	}
	const dayMonth = (t) => {
		const d = new Date(t);
		return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
	};
	/** Mail with the month's statement, sent when the owner presses "Gửi báo cáo". */
	function reportMail(row, month, cfg) {
		const ps = paidState(row, month, cfg);
		const status = !ps.paid ? "chưa thanh toán" : `đã thanh toán ${dayMonth(ps.at)}${ps.after ? `, ${ps.after} bộ ghi sau chưa thanh toán` : ""}`;
		return {
			subject: `Báo cáo công tháng ${monthLabel(month)} – ${money(row.total)}`,
			body: [
				`Chào ${row.name},`,
				"",
				`MThanglee Studio gửi bạn bảng công tháng ${monthLabel(month)}: ${row.count} bộ – ${money(row.total)} (${status}).`,
				"",
				"Chi tiết:",
				...row.entries.map(lineOf),
				"",
				"Có gì chưa đúng bạn trả lời mail này cho MThanglee Studio nhé.",
				"",
				MAIL_END
			].join("\n")
		};
	}
	// scripts/apps-script/runtime.ts
	const DB = "https://firestore.googleapis.com/v1/projects/sotay-mthanglee/databases/(default)/documents";
	function decode(v) {
		if ("stringValue" in v) return v.stringValue;
		if ("integerValue" in v) return Number(v.integerValue);
		if ("doubleValue" in v) return Number(v.doubleValue);
		if ("booleanValue" in v) return v.booleanValue;
		if ("timestampValue" in v) return v.timestampValue;
		if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue?.fields || {}).map(([k, x]) => [k, decode(x)]));
		if ("arrayValue" in v) return (v.arrayValue?.values || []).map(decode);
		return null;
	}
	function call(url, method, payload, allow404 = false) {
		const r = UrlFetchApp.fetch(url, {
			method,
			contentType: "application/json",
			muteHttpExceptions: true,
			headers: {
				Authorization: "Bearer " + ScriptApp.getOAuthToken(),
				"X-Goog-User-Project": "sotay-mthanglee"
			},
			...payload ? { payload: JSON.stringify(payload) } : {}
		});
		const code = r.getResponseCode();
		if (allow404 && code === 404) return null;
		if (code < 200 || code >= 300) throw new Error(`${method} ${code}: ${String(r.getContentText()).slice(0, 200)}`);
		return JSON.parse(r.getContentText() || "{}");
	}
	const MARGIN_MS = 3e5;
	/** One check: email every newly submitted form whose answers haven't been emailed yet.
	*  Throws when anything failed, so Google emails the owner about the failed run. */
	function kiemTraPhieu() {
		const lock = LockService.getScriptLock();
		if (!lock.tryLock(0)) return;
		try {
			const props = PropertiesService.getScriptProperties();
			const cache = CacheService.getScriptCache();
			const startedAt = /* @__PURE__ */ new Date();
			const last = props.getProperty("lastCheck");
			const since = (/* @__PURE__ */ new Date((last ? Date.parse(last) : startedAt.getTime() - 864e5) - MARGIN_MS)).toISOString();
			let rows = [];
			try {
				rows = call(`${DB}:runQuery`, "post", { structuredQuery: {
					from: [{ collectionId: "invites" }],
					where: { fieldFilter: {
						field: { fieldPath: "submittedAt" },
						op: "GREATER_THAN",
						value: { timestampValue: since }
					} }
				} });
			} catch (e) {
				for (const f of [kiemTraCong, kiemTraGiao]) try {
					f(props);
				} catch (c) {
					Logger.log(String(c));
				}
				throw e;
			}
			const to = Session.getEffectiveUser().getEmail();
			let failed = 0;
			for (const row of rows || []) try {
				const d = row.document;
				if (!d) continue;
				const id = String(d.name).split("/invites/")[1];
				const inv = decode({ mapValue: { fields: d.fields } });
				if (inv.org !== "mthanglee" || inv.status !== "submitted") continue;
				const sig = answersSig(inv.answers || {});
				if (inv.notifiedSig === sig) continue;
				const key = "sent:" + id + ":" + sig;
				if (!cache.get(key)) {
					const mail = buildEmail(inv);
					if (!mail) continue;
					MailApp.sendEmail({
						to,
						subject: mail.subject,
						body: mail.body,
						name: "Sổ Tay MThanglee"
					});
					cache.put(key, "1", 21600);
				}
				call(`${DB}/invites/${encodeURIComponent(id)}?updateMask.fieldPaths=notifiedSig`, "patch", { fields: { notifiedSig: { stringValue: sig } } });
			} catch (e) {
				failed++;
				Logger.log("Lỗi khi báo một phiếu: " + e);
			}
			let congError = "";
			try {
				kiemTraCong(props);
			} catch (e) {
				congError = String(e);
			}
			try {
				kiemTraGiao(props);
			} catch (e) {
				congError = [congError, String(e)].filter(Boolean).join(". ");
			}
			if (failed) throw new Error(`Có ${failed} phiếu chưa báo được, lần sau sẽ thử lại` + (congError ? `. ${congError}` : ""));
			props.setProperty("lastCheck", startedAt.toISOString());
			if (congError) throw new Error(congError);
		} finally {
			lock.releaseLock();
		}
	}
	const ORG_DOCS = `${DB}/orgs/mthanglee`;
	const CONG_MARGIN_MS = 18e5;
	/** How long sent marks are kept; must be longer than the query margin. */
	const CONG_KEEP_MS = 1728e5;
	/** Chấm công: mail the editor when a set is logged for them (from the first run on), when their month is marked paid,
	*  and when the owner presses "Gửi báo cáo". */
	function kiemTraCong(props) {
		const cfgDoc = call(`${ORG_DOCS}/payrollConfig/main`, "get", void 0, true);
		if (!cfgDoc) return;
		const cfg = decode({ mapValue: { fields: cfgDoc.fields } });
		const now = Date.now();
		const since = Number(props.getProperty("congSince") || 0);
		if (!since) {
			props.setProperty("congSince", String(now));
			props.setProperty("congMark", String(now));
			return;
		}
		const mark = Number(props.getProperty("congMark") || since);
		const fresh = queryPayroll([rangeFilter("createdAt", "GREATER_THAN", { integerValue: String(mark - CONG_MARGIN_MS) })]);
		const months = {};
		const monthEntries = (m) => months[m] || (months[m] = queryPayroll([rangeFilter("date", "GREATER_THAN_OR_EQUAL", { stringValue: `${m}-01` }), rangeFilter("date", "LESS_THAN_OR_EQUAL", { stringValue: `${m}-31` })]));
		const emailOf = (pid) => cfg.people.find((p) => p.id === pid)?.email?.trim();
		const sent = JSON.parse(props.getProperty("congSent") || "{}");
		const paidSent = JSON.parse(props.getProperty("congPaidSent") || "{}");
		const saveSent = () => props.setProperty("congSent", JSON.stringify(sent));
		const savePaid = () => props.setProperty("congPaidSent", JSON.stringify(paidSent));
		const reportSent = JSON.parse(props.getProperty("congReportSent") || "{}");
		const saveReport = () => props.setProperty("congReportSent", JSON.stringify(reportSent));
		let failed = 0;
		for (const x of fresh.sort((a, b) => a.createdAt - b.createdAt)) {
			if (!(x.createdAt > since) || sent[x.id]) continue;
			const to = emailOf(x.personId);
			if (!to) continue;
			try {
				const month = monthOf(x.date);
				const row = monthTotals(monthEntries(month).filter((y) => y.createdAt <= x.createdAt), month, cfg).find((r) => r.personId === x.personId);
				if (!row) continue;
				const m = entryMail(x, row);
				MailApp.sendEmail({
					to,
					subject: m.subject,
					body: m.body,
					name: "MThanglee Studio"
				});
				sent[x.id] = x.createdAt;
				saveSent();
			} catch (e) {
				failed++;
				Logger.log("Lỗi khi gửi mail chấm công: " + e);
			}
		}
		const monthMails = (reqs, done, save, mail, what) => {
			for (const [month, byPerson] of Object.entries(reqs || {})) for (const [pid, at] of Object.entries(byPerson || {})) {
				const key = `${month}:${pid}`;
				if (!at || done[key] === at || !(at > since)) continue;
				try {
					const to = emailOf(pid);
					const row = to ? monthTotals(monthEntries(month), month, cfg).find((r) => r.personId === pid) : void 0;
					if (to && row) {
						const m = mail(row, month);
						MailApp.sendEmail({
							to,
							subject: m.subject,
							body: m.body,
							name: "MThanglee Studio"
						});
					}
					done[key] = at;
					save();
				} catch (e) {
					failed++;
					Logger.log(`Lỗi khi gửi mail ${what}: ` + e);
				}
			}
		};
		monthMails(cfg.paid, paidSent, savePaid, paidMail, "đã thanh toán");
		monthMails(cfg.report, reportSent, saveReport, (row, month) => reportMail(row, month, cfg), "báo cáo");
		const keepFrom = now - CONG_KEEP_MS;
		props.setProperty("congSince", String(Math.max(since, keepFrom)));
		for (const [k, t] of Object.entries(sent)) if (t < keepFrom) delete sent[k];
		for (const list of [paidSent, reportSent]) for (const [k, t] of Object.entries(list)) if (t < keepFrom) delete list[k];
		saveSent();
		savePaid();
		saveReport();
		props.setProperty("congMark", String(now));
		if (failed) throw new Error(`Có ${failed} mail chấm công chưa gửi được, lần sau sẽ thử lại`);
	}
	const rangeFilter = (fieldPath, op, value) => ({ fieldFilter: {
		field: { fieldPath },
		op,
		value
	} });
	/** Sets matching the filters (range filters on one field need no extra index). */
	function queryPayroll(filters) {
		return (call(`${ORG_DOCS}:runQuery`, "post", { structuredQuery: {
			from: [{ collectionId: "payroll" }],
			where: filters.length > 1 ? { compositeFilter: {
				op: "AND",
				filters
			} } : filters[0]
		} }) || []).filter((r) => r.document).map((r) => ({
			...decode({ mapValue: { fields: r.document.fields } }),
			id: String(r.document.name).split("/payroll/")[1]
		}));
	}
	/** Run once after pasting: checks every minute from now on. */
	function caiDat() {
		for (const t of ScriptApp.getProjectTriggers()) if (t.getHandlerFunction && t.getHandlerFunction() === "kiemTraPhieu") ScriptApp.deleteTrigger(t);
		ScriptApp.newTrigger("kiemTraPhieu").timeBased().everyMinutes(1).create();
		kiemTraPhieu();
		Logger.log("Đã cài xong: mỗi phút Sổ Tay sẽ kiểm tra phiếu mới và gửi email cho " + Session.getEffectiveUser().getEmail());
	}
	/** Sends a sample email so you can see what it looks like. */
	function guiThu() {
		const mail = buildEmail({
			kind: "Cưới",
			answers: {
				bride: "Lan",
				groom: "Minh",
				date: "2027-02-15",
				phoneGroom: "0905 000 000",
				tArrive: "08:00"
			}
		});
		MailApp.sendEmail({
			to: Session.getEffectiveUser().getEmail(),
			subject: "[Thử] " + mail.subject,
			body: mail.body,
			name: "Sổ Tay MThanglee"
		});
		Logger.log("Đã gửi email thử.");
	}
	const GIAO_MARGIN_MS = 12e4;
	const GIAO_RETRY_MS = 36e5;
	const EV = "giaoEv:";
	const AS = "giaoAs:";
	const vnHour = (d) => Number(new Intl.DateTimeFormat("en-GB", {
		timeZone: "Asia/Ho_Chi_Minh",
		hour: "2-digit",
		hourCycle: "h23"
	}).format(d));
	const shortHash = (s) => {
		let h = 0;
		for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0;
		return (h >>> 0).toString(36);
	};
	function queryWeddings(filters) {
		return (call(`${ORG_DOCS}:runQuery`, "post", { structuredQuery: {
			from: [{ collectionId: "weddings" }],
			where: filters.length > 1 ? { compositeFilter: {
				op: "AND",
				filters
			} } : filters[0]
		} }) || []).filter((r) => r.document).map((r) => ({
			...decode({ mapValue: { fields: r.document.fields } }),
			id: String(r.document.name).split("/weddings/")[1]
		}));
	}
	/** Each morning (first run from 07:00): mail due reminders and bring the calendar in line.
	*  Every minute: re-check the calendar for weddings changed since the last run, or all of them when the day
	*  settings changed (no mails). A failed morning run is retried at most hourly, so a lasting error can't burn
	*  the free plan's reads or resend mails every minute. */
	function kiemTraGiao(props) {
		const orgD = call(ORG_DOCS, "get", void 0, true);
		if (!orgD) return;
		const org = decode({ mapValue: { fields: orgD.fields } });
		const cfg = deliverCfg(org);
		const now = /* @__PURE__ */ new Date(), today = todayVN(now), nowIso = now.toISOString();
		const retryAt = Number(props.getProperty("giaoRetry") || 0);
		const daily = props.getProperty("giaoDay") !== today && vnHour(now) >= 7 && now.getTime() - retryAt >= GIAO_RETRY_MS;
		let since = cfg.since;
		if (!since) {
			if (!daily) return;
			since = today;
			call(`${ORG_DOCS}?updateMask.fieldPaths=deliverSince`, "patch", { fields: { deliverSince: { stringValue: today } } });
		}
		const cfgSig = [
			cfg.photoDays,
			cfg.videoDays,
			cfg.remindDays
		].join("/");
		const resync = !daily && (!!props.getProperty("giaoCfg") && props.getProperty("giaoCfg") !== cfgSig || !props.getProperty("giaoAsV1"));
		const mark = props.getProperty("giaoMark");
		const windowFrom = addDays(today, -(Math.max(cfg.photoDays, cfg.videoDays) + 30));
		let ws;
		if (daily || resync) ws = queryWeddings([rangeFilter("date", "GREATER_THAN_OR_EQUAL", { stringValue: windowFrom }), rangeFilter("date", "LESS_THAN_OR_EQUAL", { stringValue: today })]);
		else {
			if (!mark) {
				props.setProperty("giaoMark", nowIso);
				return;
			}
			ws = queryWeddings([rangeFilter("serverAt", "GREATER_THAN", { timestampValue: (/* @__PURE__ */ new Date(Date.parse(mark) - GIAO_MARGIN_MS)).toISOString() })]);
			if (!ws.length) {
				props.setProperty("giaoMark", nowIso);
				return;
			}
		}
		const cfgDoc = call(`${ORG_DOCS}/payrollConfig/main`, "get", void 0, true);
		const people = cfgDoc ? decode({ mapValue: { fields: cfgDoc.fields } }).people || [] : [];
		const owner = String(Session.getEffectiveUser().getEmail() || "").toLowerCase();
		const emailOf = (by) => {
			return (by && people.find((x) => x.id === by.id && !x.hidden))?.email?.trim().toLowerCase() || "";
		};
		const prevSent = JSON.parse(props.getProperty("giaoSent") || "{}");
		const sent = {};
		for (const [k, d] of Object.entries(prevSent)) if (d === today) sent[k] = d;
		const saveSent = () => props.setProperty("giaoSent", JSON.stringify(sent));
		const evGet = (key) => {
			const v = props.getProperty(EV + key);
			return v ? JSON.parse(v) : null;
		};
		const cal = CalendarApp.getDefaultCalendar();
		const seen = {};
		const assigned = {};
		let failed = 0;
		const syncEvent = (key, want) => {
			const cur = evGet(key);
			if (!want) {
				if (cur) {
					const ev = cal.getEventById(cur.id);
					if (ev) ev.deleteEvent();
					props.deleteProperty(EV + key);
				}
				return;
			}
			const sig = shortHash([
				want.title,
				want.date,
				want.guest,
				want.description,
				cfg.remindDays
			].join("|"));
			if (cur && cur.sig === sig) return;
			const day = /* @__PURE__ */ new Date(want.date + "T00:00:00+07:00");
			let ev = cur ? cal.getEventById(cur.id) : null;
			if (ev) {
				ev.setTitle(want.title);
				ev.setDescription(want.description);
				ev.setAllDayDate(day);
				for (const g of ev.getGuestList()) if (g.getEmail() !== want.guest) ev.removeGuest(g.getEmail());
				if (want.guest && !ev.getGuestList().some((g) => g.getEmail() === want.guest)) ev.addGuest(want.guest);
			} else {
				ev = cal.createAllDayEvent(want.title, day, {
					description: want.description,
					guests: want.guest,
					sendInvites: true
				});
				props.setProperty(EV + key, JSON.stringify({
					id: ev.getId(),
					sig: ""
				}));
			}
			ev.removeAllReminders();
			ev.addPopupReminder(cfg.remindDays * 24 * 60);
			props.setProperty(EV + key, JSON.stringify({
				id: ev.getId(),
				sig
			}));
		};
		for (const w of ws) {
			const list = !w.cancelled && !w.hidden && !w.purged && !!w.date ? deadlines(w, cfg, today) : [];
			for (const kind of ["photo", "video"]) {
				const key = `${w.id}:${kind}`;
				seen[key] = true;
				const d = list.find((x) => x.kind === kind);
				const open = !!d && tracked(d, today, since);
				const by = kind === "photo" ? w.photoBy : w.videoBy, ed = emailOf(by);
				if (!by) props.deleteProperty(AS + key);
				else if (open && ed && ed !== owner && props.getProperty(AS + key) !== by.id) (assigned[ed] || (assigned[ed] = {
					name: by.name,
					items: []
				})).items.push({
					w,
					kind,
					due: d.due,
					key,
					pid: by.id
				});
				try {
					if (daily && open) {
						if (reminderFor(d.due, today, cfg.remindDays) && sent[key] !== today) {
							const m = deliverMail(w, kind, d.due, today, by?.name, ed ? by?.name : "");
							MailApp.sendEmail({
								to: [owner, ed].filter((x, i, a) => x && a.indexOf(x) === i).join(","),
								subject: m.subject,
								body: m.body,
								name: "MThanglee Studio"
							});
							sent[key] = today;
							saveSent();
						}
					}
					const ev = deliverEvent(w, kind, d ? d.due : "");
					syncEvent(key, open && w.date <= today ? {
						...ev,
						guest: ed && ed !== owner ? ed : ""
					} : null);
				} catch (e) {
					failed++;
					Logger.log("Lỗi hạn bàn giao " + key + ": " + e);
				}
			}
		}
		for (const [to, a] of Object.entries(assigned)) try {
			const m = assignMail(a.name, a.items, today, cfg.remindDays);
			MailApp.sendEmail({
				to,
				subject: m.subject,
				body: m.body,
				name: "MThanglee Studio"
			});
			for (const x of a.items) props.setProperty(AS + x.key, x.pid);
		} catch (e) {
			failed++;
			Logger.log("Lỗi mail giao việc " + to + ": " + e);
		}
		if (daily || resync) {
			for (const p of Object.keys(props.getProperties())) if (p.startsWith(EV) && !seen[p.slice(7)]) try {
				syncEvent(p.slice(7), null);
			} catch (e) {
				failed++;
				Logger.log("Lỗi xoá lịch " + p + ": " + e);
			}
		}
		if (daily) saveSent();
		props.setProperty("giaoCfg", cfgSig);
		props.setProperty("giaoAsV1", "1");
		if (failed) {
			if (daily) props.setProperty("giaoRetry", String(now.getTime()));
			throw new Error(`Có ${failed} việc hạn bàn giao chưa xong, lần sau sẽ thử lại`);
		}
		if (daily) {
			props.setProperty("giaoDay", today);
			props.setProperty("giaoRetry", "0");
		}
		props.setProperty("giaoMark", nowIso);
	}
	exports.caiDat = caiDat;
	exports.guiThu = guiThu;
	exports.kiemTraPhieu = kiemTraPhieu;
	return exports;
})({});

function kiemTraPhieu() { SoTay.kiemTraPhieu() }
function caiDat() { SoTay.caiDat() }
function guiThu() { SoTay.guiThu() }
