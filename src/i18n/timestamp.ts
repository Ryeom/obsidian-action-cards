// Use local time and keep file names free of path separators and colons.
export function timestamp(date: Date) {
	const pad = (n: number) => String(n).padStart(2, "0");
	return {
		year: date.getFullYear(), month: pad(date.getMonth() + 1), day: pad(date.getDate()),
		hour: pad(date.getHours()), minute: pad(date.getMinutes()), second: pad(date.getSeconds())
	};
}

export type Timestamp = ReturnType<typeof timestamp>;
