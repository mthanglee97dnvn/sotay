// Sổ Tay MThanglee – báo phiếu mới qua email. Tạo tự động bởi web/scripts/build-apps-script.mjs, đừng sửa tay.
var SoTay = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// src/domain/ceremony.ts
	const ALL = [
		{
			k: "kind",
			l: "Loại lễ",
			type: "select",
			opts: [
				"Cưới",
				"Đính hôn",
				"Tiệc báo hỷ"
			]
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
			sec: "Nhà gái",
			hideFor: ["Tiệc báo hỷ"]
		},
		{
			k: "addrBride",
			l: "Địa chỉ nhà gái",
			full: true,
			hint: "Nếu khó tìm, dán link Google Maps",
			hideFor: ["Tiệc báo hỷ"]
		},
		{
			k: "tMakeup",
			l: "Giờ makeup (trang điểm)",
			type: "time",
			hideFor: ["Tiệc báo hỷ"]
		},
		{
			k: "tMakeupDone",
			l: "Giờ cô dâu cần makeup xong",
			type: "time",
			derived: true,
			from: "tArrive",
			hideFor: ["Tiệc báo hỷ"],
			hint: "Tự tính: trước giờ nhà trai trình lễ 1 tiếng 30 phút, để ekip có mặt và bắt đầu chụp",
			per: { "Đính hôn": {
				minus: 60,
				hint: "Tự tính: trước giờ nhà trai trình lễ 1 tiếng, để ekip có mặt và bắt đầu chụp"
			} }
		},
		{
			k: "tCrewBride",
			l: "Giờ ekip có mặt ở nhà gái",
			type: "time",
			derived: true,
			from: "tArrive",
			minus: 105,
			hideFor: ["Tiệc báo hỷ"],
			hint: "Tự tính: trước giờ cô dâu makeup xong 15 phút",
			per: { "Đính hôn": { minus: 75 } }
		},
		{
			sec: "Nhà trai",
			hideFor: ["Tiệc báo hỷ"]
		},
		{
			k: "addrGroom",
			l: "Địa chỉ nhà trai",
			req: true,
			full: true,
			hint: "Nếu khó tìm, dán link Google Maps",
			hideFor: ["Tiệc báo hỷ"]
		},
		{
			k: "tDepart",
			l: "Giờ nhà trai xuất phát đến nhà gái",
			type: "time",
			hideFor: ["Tiệc báo hỷ"]
		},
		{
			k: "tCrewGroom",
			l: "Giờ ekip có mặt ở nhà trai",
			type: "time",
			derived: true,
			from: "tDepart",
			hideFor: ["Tiệc báo hỷ"],
			hint: "Tự tính: trước giờ nhà trai xuất phát 1 tiếng 30 phút",
			per: { "Đính hôn": {
				minus: 60,
				hint: "Tự tính: trước giờ nhà trai xuất phát 1 tiếng"
			} }
		},
		{
			k: "tArrive",
			l: "Giờ nhà trai có mặt tại nhà gái & trình lễ",
			type: "time",
			hideFor: ["Tiệc báo hỷ"]
		},
		{
			k: "tRuoc",
			l: "Giờ rước dâu từ nhà gái về nhà trai",
			type: "time",
			hideFor: ["Đính hôn", "Tiệc báo hỷ"]
		},
		{
			sec: "Nhà hàng",
			hideFor: ["Đính hôn"]
		},
		{
			k: "addrRest",
			l: "Địa chỉ nhà hàng",
			full: true,
			hint: "Tên nhà hàng / sảnh, hoặc link Google Maps",
			hideFor: ["Đính hôn"],
			reqFor: ["Tiệc báo hỷ"]
		},
		{
			k: "tWelcome",
			l: "Giờ đón khách tại nhà hàng",
			type: "time",
			hideFor: ["Đính hôn"]
		},
		{
			k: "tParty",
			l: "Giờ đãi tiệc tại nhà hàng",
			type: "time",
			hideFor: ["Đính hôn"]
		},
		{
			k: "tMakeupDone",
			l: "Giờ cô dâu cần makeup xong",
			type: "time",
			derived: true,
			from: "tWelcome",
			hideFor: ["Cưới", "Đính hôn"],
			hint: "Tự tính: trước giờ đón khách 1 tiếng 30 phút, để ekip có mặt và bắt đầu chụp"
		}
	];
	/** Form fields (with section headers) for a ceremony kind. */
	function fieldsFor(kind) {
		return ALL.filter((f) => !f.hideFor?.includes(kind)).map(({ hideFor, reqFor, per, ...f }) => ({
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
		"tParty"
	];
	ALL.filter((f) => f.k && !f.derived).map((f) => f.k);
	// src/domain/types.ts
	const KINDS = [
		"Cưới",
		"Đính hôn",
		"Tiệc báo hỷ"
	];
	const coupleName = (w) => [w.bride, w.groom].map((s) => (s || "").trim()).filter(Boolean).join(" & ") || "Chưa có tên";
	new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Ho_Chi_Minh",
		year: "numeric",
		month: "2-digit",
		day: "2-digit"
	});
	const dmy = (date) => date ? `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}` : "";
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
		"addrRest"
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
				try {
					kiemTraCong(props);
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
	exports.caiDat = caiDat;
	exports.guiThu = guiThu;
	exports.kiemTraPhieu = kiemTraPhieu;
	return exports;
})({});

function kiemTraPhieu() { SoTay.kiemTraPhieu() }
function caiDat() { SoTay.caiDat() }
function guiThu() { SoTay.guiThu() }
