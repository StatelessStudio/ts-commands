import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
	type Mock,
	type MockInstance,
} from 'vitest';
import { LoadingIndicator } from '../../src/loading-indicator';

describe('LoadingIndicator', () => {
	let loadingIndicator: LoadingIndicator;
	let write: MockInstance<typeof process.stdout.write>;
	let cursorTo: Mock<(column: number) => void>;
	let clearLine: Mock<(direction: number) => void>;
	let moveCursor: Mock<(dx: number, dy: number) => void>;
	const properties = ['isTTY', 'cursorTo', 'clearLine', 'moveCursor'] as const;
	let descriptors: (PropertyDescriptor | undefined)[];

	beforeEach(() => {
		descriptors = properties.map((property) =>
			Object.getOwnPropertyDescriptor(process.stdout, property)
		);
		cursorTo = vi.fn();
		clearLine = vi.fn();
		moveCursor = vi.fn();
		Object.defineProperties(process.stdout, {
			isTTY: { configurable: true, value: true },
			cursorTo: { configurable: true, value: cursorTo },
			clearLine: { configurable: true, value: clearLine },
			moveCursor: { configurable: true, value: moveCursor },
		});
		write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
		vi.useFakeTimers();
		loadingIndicator = new LoadingIndicator();
	});

	afterEach(() => {
		loadingIndicator.stop(true);
		vi.useRealTimers();
		properties.forEach((property, index) => {
			const descriptor = descriptors[index];
			if (descriptor) {
				Object.defineProperty(process.stdout, property, descriptor);
			}
			else {
				Reflect.deleteProperty(process.stdout, property);
			}
		});
		vi.restoreAllMocks();
	});

	it('should redraw frames at column zero on the current row', () => {
		loadingIndicator.start('Loading...');
		expect(cursorTo).toHaveBeenCalledBefore(clearLine);
		expect(clearLine).toHaveBeenCalledBefore(write);
		vi.advanceTimersByTime(300);

		expect(write.mock.calls).toEqual([
			['| Loading... '],
			['/ Loading... '],
			['- Loading... '],
			['\\ Loading... '],
		]);
		expect(cursorTo.mock.calls).toEqual([[0], [0], [0], [0]]);
		expect(clearLine.mock.calls).toEqual([[0], [0], [0], [0]]);
		expect(moveCursor).not.toHaveBeenCalled();
	});

	it('should retain updated messages on subsequent frames', () => {
		loadingIndicator.start('Loading...');
		loadingIndicator.updateMessage('Processing...');
		vi.advanceTimersByTime(100);

		expect(write.mock.calls).toEqual([
			['| Loading... '],
			['| Processing... '],
			['/ Processing... '],
		]);
		expect(cursorTo).toHaveBeenCalledTimes(3);
		expect(clearLine).toHaveBeenCalledTimes(3);
		expect(moveCursor).not.toHaveBeenCalled();
	});

	it('should clear the current row and cancel animation when stopped', () => {
		loadingIndicator.start('Loading...');
		loadingIndicator.stop();
		vi.advanceTimersByTime(500);

		expect(cursorTo.mock.calls).toEqual([[0], [0]]);
		expect(clearLine.mock.calls).toEqual([[0], [0]]);
		expect(write).toHaveBeenCalledExactlyOnceWith('| Loading... ');
		expect(moveCursor).not.toHaveBeenCalled();
	});

	it('should finish with a newline when keeping output', () => {
		loadingIndicator.start('Loading...');
		loadingIndicator.stop(false);
		vi.advanceTimersByTime(500);

		expect(write.mock.calls).toEqual([['| Loading... '], ['\n']]);
		expect(clearLine).toHaveBeenCalledTimes(1);
	});

	it('should respect clearOnStop by default', () => {
		loadingIndicator = new LoadingIndicator({ clearOnStop: false });
		loadingIndicator.start('Loading...');
		loadingIndicator.stop();

		expect(write).toHaveBeenCalledWith('\n');
		expect(clearLine).toHaveBeenCalledTimes(1);
	});

	it('should allow an explicit stop argument to override clearOnStop', () => {
		loadingIndicator = new LoadingIndicator({ clearOnStop: false });
		loadingIndicator.start('Loading...');
		loadingIndicator.stop(true);

		expect(write).not.toHaveBeenCalledWith('\n');
		expect(clearLine).toHaveBeenCalledTimes(2);
	});

	it('should restart at the first frame after stopping', () => {
		loadingIndicator.start('First');
		vi.advanceTimersByTime(100);
		loadingIndicator.stop();
		loadingIndicator.start('Second');

		expect(write).toHaveBeenCalledWith('/ First ');
		expect(write).toHaveBeenLastCalledWith('| Second ');
	});

	it('should not start twice while already running', () => {
		loadingIndicator.start('Loading...');
		loadingIndicator.start('Another message...');
		vi.advanceTimersByTime(100);

		expect(write.mock.calls).toEqual([['| Loading... '], ['/ Loading... ']]);
	});

	it('should not update or clear output when not running', () => {
		loadingIndicator.updateMessage('Message');
		loadingIndicator.stop();

		expect(write).not.toHaveBeenCalled();
		expect(cursorTo).not.toHaveBeenCalled();
		expect(clearLine).not.toHaveBeenCalled();
	});

	it('should cycle custom frames at the configured duration', () => {
		loadingIndicator = new LoadingIndicator({
			frames: ['a', 'b'],
			frameDuration: 200,
		});
		loadingIndicator.start();
		vi.advanceTimersByTime(199);
		expect(write).toHaveBeenCalledExactlyOnceWith('a ');
		vi.advanceTimersByTime(201);
		expect(write.mock.calls).toEqual([['a '], ['b '], ['a ']]);
	});

	it('should hide messages when showMessage is false', () => {
		loadingIndicator = new LoadingIndicator({ showMessage: false });
		loadingIndicator.start('Hidden');
		loadingIndicator.updateMessage('Also hidden');
		vi.advanceTimersByTime(100);

		expect(write.mock.calls).toEqual([['| '], ['| '], ['/ ']]);
	});

	it('should print plain messages for non-TTY output', () => {
		Object.defineProperty(process.stdout, 'isTTY', { value: false });
		loadingIndicator.start('Loading...');
		vi.advanceTimersByTime(500);
		loadingIndicator.updateMessage('Processing...');
		loadingIndicator.stop(false);

		expect(write.mock.calls).toEqual([['Loading...\n'], ['Processing...\n']]);
		expect(cursorTo).not.toHaveBeenCalled();
		expect(clearLine).not.toHaveBeenCalled();
		expect(moveCursor).not.toHaveBeenCalled();
	});

	it('should hide messages for non-TTY output', () => {
		Object.defineProperty(process.stdout, 'isTTY', { value: false });
		loadingIndicator = new LoadingIndicator({ showMessage: false });
		loadingIndicator.start('Hidden');
		loadingIndicator.updateMessage('Also hidden');
		vi.advanceTimersByTime(500);
		loadingIndicator.stop();

		expect(write).not.toHaveBeenCalled();
	});

	it('should use plain output when cursor controls are unavailable', () => {
		Object.defineProperty(process.stdout, 'cursorTo', {
			value: undefined,
		});
		loadingIndicator.start('Loading...');
		vi.advanceTimersByTime(500);
		loadingIndicator.stop();

		expect(write).toHaveBeenCalledExactlyOnceWith('Loading...\n');
		expect(clearLine).not.toHaveBeenCalled();
	});

	it('should return operation results and stop the animation', async () => {
		const operation = vi
			.fn<() => Promise<string>>()
			.mockResolvedValue('Result');

		const result = await loadingIndicator.runWithIndicator(
			'Loading...',
			operation
		);
		vi.advanceTimersByTime(500);

		expect(result).toBe('Result');
		expect(operation).toHaveBeenCalledTimes(1);
		expect(write).toHaveBeenCalledExactlyOnceWith('| Loading... ');
		expect(clearLine).toHaveBeenCalledTimes(2);
	});

	it('should propagate operation errors and stop the animation', async () => {
		const error = new Error('Operation failed');
		const operation = async () => {
			throw error;
		};

		await expect(
			loadingIndicator.runWithIndicator('Loading...', operation)
		).rejects.toBe(error);
		vi.advanceTimersByTime(500);

		expect(write).toHaveBeenCalledExactlyOnceWith('| Loading... ');
		expect(clearLine).toHaveBeenCalledTimes(2);
	});

	it('should respect clearOnStop when wrapping an operation', async () => {
		loadingIndicator = new LoadingIndicator({ clearOnStop: false });
		await loadingIndicator.runWithIndicator('Loading...', async () => 'Result');

		expect(write.mock.calls).toEqual([['| Loading... '], ['\n']]);
		expect(clearLine).toHaveBeenCalledTimes(1);
	});
});
