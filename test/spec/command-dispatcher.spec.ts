import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandDispatcher, OptionType } from '../../src';
import { MockCommand } from '../mock/mock-command';
import { MockConsole } from '../mock/mock-console';

describe('CommandDispatcher', () => {
	let mockConsole: MockConsole;
	let mockExit: ReturnType<typeof mockProcessExit>;
	const originalArgv = process.argv;

	function mockProcessExit() {
		return vi
			.spyOn(process, 'exit')
			.mockImplementation(vi.fn<typeof process.exit>());
	}

	beforeEach(() => {
		mockConsole = new MockConsole();
		mockExit = mockProcessExit();
	});

	afterEach(() => {
		process.argv = originalArgv;
		vi.restoreAllMocks();
	});

	it('should initialize with provided commands', () => {
		const dispatcher = new CommandDispatcher({
			commands: [MockCommand],
		});

		expect(dispatcher.commands.length).toBe(1);
		expect(dispatcher.commands[0]).toBeInstanceOf(MockCommand);
	});

	it('shows help and exits if no subcommand is provided', async () => {
		process.argv = ['node', 'script.js'];
		const dispatcher = new CommandDispatcher({
			commands: [MockCommand],
		});

		const helpSpy = vi.spyOn(dispatcher, 'help').mockImplementation(() => {});

		await dispatcher.dispatch();

		expect(helpSpy).toHaveBeenCalled();
		mockConsole.expectStderr('Please provide a subcommand.\n');
		expect(mockExit).toHaveBeenCalledWith(1);
	});

	it('shows help and exits if subcommand is not found', async () => {
		process.argv = ['node', 'script.js', 'unknown'];
		const dispatcher = new CommandDispatcher({
			commands: [MockCommand],
		});

		const helpSpy = vi.spyOn(dispatcher, 'help').mockImplementation(() => {});

		await dispatcher.dispatch();

		expect(helpSpy).toHaveBeenCalled();
		mockConsole.expectStderr('Subcommand not found: unknown\n');
		expect(mockExit).toHaveBeenCalledWith(1);
	});

	it('should run the specified subcommand', async () => {
		process.argv = ['node', 'script.js', 'mock', 'val1', 'val2'];

		class MockCommandWithPositionals extends MockCommand {
			override positional = [
				{ key: 'arg1', type: OptionType.string },
				{ key: 'arg2', type: OptionType.string },
			];
		}

		const dispatcher = new CommandDispatcher({
			commands: [MockCommandWithPositionals],
		});

		const commandSpy = vi
			.spyOn(MockCommandWithPositionals.prototype, 'handle')
			.mockResolvedValue(undefined);

		await dispatcher.dispatch();

		expect(commandSpy).toHaveBeenCalledWith({ arg1: 'val1', arg2: 'val2' });
		expect(mockExit).toHaveBeenCalledWith(0);
	});

	it('should display help information', async () => {
		const dispatcher = new CommandDispatcher({
			commands: [MockCommand],
		});

		await dispatcher.help();

		mockConsole.expectStdout('Subcommands:\n  mock (m): Mock command\n');
	});

	it('exits returning 0 when command is successful', async () => {
		const dispatcher = new CommandDispatcher({
			commands: [MockCommand],
		});

		const dispatchSpy = vi
			.spyOn(dispatcher, 'dispatch')
			.mockResolvedValue(undefined);

		dispatcher.run();

		await vi.waitFor(() => expect(mockExit).toHaveBeenCalledWith(0));

		expect(dispatchSpy).toHaveBeenCalled();
	});

	it('should run command with alias', async () => {
		const dispatcher = new CommandDispatcher({
			commands: [MockCommand],
		});

		// Set up process.argv after dispatcher creation
		process.argv = ['node', 'script.js', 'm'];

		const commandSpy = vi
			.spyOn(MockCommand.prototype, 'handle')
			.mockResolvedValue(undefined);

		await dispatcher.dispatch();

		expect(commandSpy).toHaveBeenCalledWith({});
		expect(mockExit).toHaveBeenCalledWith(0);
	});

	it('should find command by alias using getCommandByKey', async () => {
		const dispatcher = new CommandDispatcher({
			commands: [MockCommand],
		});

		expect(dispatcher.getCommandByKey('mock')).toBeDefined();
		expect(dispatcher.getCommandByKey('m')).toBeDefined();
		expect(dispatcher.getCommandByKey('mck')).toBeUndefined();
	});

	it('exits returning 1 when dispatch throws an error', async () => {
		const dispatcher = new CommandDispatcher({
			commands: [MockCommand],
		});

		const dispatchSpy = vi
			.spyOn(dispatcher, 'dispatch')
			.mockRejectedValue(new Error('Dispatch error'));

		dispatcher.run();

		await vi.waitFor(() => expect(mockExit).toHaveBeenCalledWith(1));

		expect(dispatchSpy).toHaveBeenCalled();
		mockConsole.expectStderrContains(
			'Error running command: Error: Dispatch error'
		);
	});
});
