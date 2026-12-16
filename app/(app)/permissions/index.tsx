"use client";
import { Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { api, message } from "@/api/base_url";
import ErrorMessage from "@/components/Error";
import Pagination from "@/components/Pagination";
import Popup from "@/components/Popup";
import RecordForm, { type Field } from "@/components/RecordForm";
import Skeleton from "@/components/Skeleton";
import { can } from "@/constraints/permissions";
import type { Row } from "@/constraints/records";
import { useAppSelector } from "@/redux/hooks";
import { toast } from "@/redux/provider";

type PermissionGroup = {
	module: string;
	actions: string[];
	descriptions: string[];
};

const createFields: Field[] = [
	{
		name: "module",
		required: true,
		choices: [
			"hotels",
			"clients",
			"destinations",
			"quaries",
			"transports",
			"policies",
			"terms",
			"payments",
			"users",
			"organization",
			"branches",
			"invoices",
			"permissions",
		],
	},
	{
		name: "action",
		required: true,
		choices: ["create", "read", "update", "delete"],
	},
];

function groupPermissions(rows: Row[]): PermissionGroup[] {
	const grouped = new Map<string, PermissionGroup>();
	for (const row of rows) {
		const module = String(row.module || "—");
		let group = grouped.get(module);
		if (!group) {
			group = {
				module,
				actions: [],
				descriptions: [],
			};
			grouped.set(module, group);
		}
		if (row.action && !group.actions.includes(String(row.action)))
			group.actions.push(String(row.action));
		if (
			row.description &&
			!group.descriptions.includes(String(row.description))
		)
			group.descriptions.push(String(row.description));
	}
	return [...grouped.values()].map((group) => ({
		...group,
		actions: group.actions.sort(),
		descriptions: group.descriptions.sort(),
	}));
}

export default function Permissions() {
	const auth = useAppSelector((s) => s.auth!);
	const read = can(auth, "permissions", "read");
	const create = can(auth, "permissions", "create");
	const [rows, setRows] = useState<Row[]>([]);
	const [loading, setLoading] = useState(read);
	const [error, setError] = useState("");
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
	const [refresh, reload] = useState(0);
	const [creating, setCreating] = useState(false);

	const groups = groupPermissions(rows);
	const filtered = groups.filter((group) =>
		group.module.toLowerCase().includes(search.trim().toLowerCase()),
	);
	const visible = filtered.slice((page - 1) * 12, page * 12);

	useEffect(() => {
		if (!read) return;
		if (refresh) setPage(1);
		const controller = new AbortController();
		async function get_permissions() {
			setLoading(true);
			setError("");
			try {
				const { data } = await api.get("/user/permissions", {
					signal: controller.signal,
				});
				setRows(data.data);
			} catch (err) {
				if (!controller.signal.aborted) {
					if (
						(err as { response?: { status: number } }).response?.status === 404
					)
						setRows([]);
					else setError(message(err));
				}
			} finally {
				if (!controller.signal.aborted) setLoading(false);
			}
		}
		get_permissions();
		return () => controller.abort();
	}, [read, refresh]);

	async function savePermission(body: Row) {
		await api.post("/user/permission/create", body);
		setCreating(false);
		toast("Permission created");
		reload((n) => n + 1);
	}

	return (
		<div className="grid min-w-0 grid-cols-1 gap-5">
			<h1 className="font-semibold tracking-tight text-2xl md:text-[27px]">
				Permissions
			</h1>
			<ErrorMessage text={error} />
			{!read ? (
				<div className="min-w-0 rounded-2xl border border-line bg-panel p-10 text-center text-muted shadow-xs">
					Your access does not include listing permissions.
				</div>
			) : (
				<>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div className="relative min-w-44 max-w-lg flex-1">
							<Search
								className="absolute top-3 left-3 text-muted"
								size={17}
								aria-hidden="true"
							/>
							<input
								className="w-full min-w-0 max-w-full rounded-lg border border-line bg-panel py-2.5 pr-3 pl-10 text-sm font-normal text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-primary"
								type="search"
								placeholder="Search modules…"
								aria-label="Search modules"
								value={search}
								onChange={(event) => {
									setSearch(event.target.value);
									setPage(1);
								}}
							/>
						</div>
						{create && (
							<button
								type="button"
								className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary-hover px-4 py-2.5 text-[13px] font-semibold text-white transition duration-200 hover:brightness-110 active:scale-[.98] dark:bg-primary dark:text-sidebar"
								onClick={() => setCreating(true)}
							>
								<Plus size={16} />
								Create Permission
							</button>
						)}
					</div>
					{loading ? (
						<Skeleton />
					) : error ? (
						<button
							type="button"
							className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-4 py-2.5 text-[13px] font-semibold transition duration-200 hover:bg-canvas hover:text-primary"
							onClick={() => reload((n) => n + 1)}
						>
							Try again
						</button>
					) : !visible.length ? (
						<div className="min-w-0 rounded-2xl border border-line bg-panel p-10 text-center text-muted shadow-xs">
							No matching modules.
						</div>
					) : (
						<div className="overflow-x-auto rounded-xl border border-line bg-panel">
							<table className="w-full">
								<thead>
									<tr>
										{["Module", "Actions", "Description"].map((heading) => (
											<th
												className="whitespace-nowrap border-b border-line bg-soft px-4 py-3.5 text-left text-xs font-semibold text-muted"
												key={heading}
											>
												{heading}
											</th>
										))}
									</tr>
								</thead>
								<tbody>
									{visible.map((group) => (
										<tr className="hover:bg-soft" key={group.module}>
											<td className="whitespace-nowrap border-b border-line px-4 py-3.5 text-left text-[13px] font-semibold">
												{group.module}
											</td>
											<td className="border-b border-line px-4 py-3.5 text-left text-[13px]">
												<div className="flex flex-wrap gap-1.5">
													{group.actions.map((action) => (
														<span
															className="rounded-md bg-soft px-2 py-1 text-xs"
															key={action}
														>
															{action}
														</span>
													))}
												</div>
											</td>
											<td className="border-b border-line px-4 py-3.5 text-left text-[13px]">
												{group.descriptions.join(" · ") || "—"}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
					<Pagination page={page} total={filtered.length} change={setPage} />
				</>
			)}
			{creating && (
				<Popup title="Create Permission" close={() => setCreating(false)}>
					<RecordForm
						fields={createFields}
						save={savePermission}
						cancel={() => setCreating(false)}
					/>
				</Popup>
			)}
		</div>
	);
}
