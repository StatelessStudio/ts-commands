import { expect, vi } from 'vitest';

export class MockConsole {
	public readonly stdout = vi
		.spyOn(console, 'log')
		.mockImplementation(() => {});
	public readonly stderr = vi
		.spyOn(console, 'error')
		.mockImplementation(() => {});

	public expectStdout(expected: string): void {
		expect(this.output(this.stdout.mock.calls)).toBe(expected);
	}

	public expectStderr(expected: string): void {
		expect(this.output(this.stderr.mock.calls)).toBe(expected);
	}

	public expectStderrContains(expected: string): void {
		expect(this.output(this.stderr.mock.calls)).toContain(expected);
	}

	private output(calls: unknown[][]): string {
		return calls.map((args) => args.map(String).join(' ') + '\n').join('');
	}
}
