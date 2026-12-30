import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MockConsole } from '../mock/mock-console';
import { Command, CommandRunner } from '../../src';
import { ArgumentParser, ParsedArguments } from '../../src/argument-parser';
import { MockCommand } from '../mock/mock-command';

describe('CommandRunner', () => {
	let command: Command;
	let commandRunner: CommandRunner;
	let mockConsole: MockConsole;
	let mockExit: ReturnType<typeof mockProcessExit>;

	function mockProcessExit() {
		return vi
			.spyOn(process, 'exit')
			.mockImplementation(vi.fn<typeof process.exit>());
	}

	beforeEach(() => {
		command = new MockCommand();
		commandRunner = new CommandRunner(command);
		mockConsole = new MockConsole();
		mockExit = mockProcessExit();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('should parse arguments using ArgumentParser', () => {
		const args = ['arg1', 'arg2'];
		const parseSpy = vi
			.spyOn(ArgumentParser.prototype, 'parse')
			.mockReturnValue({ parsed: true });

		const result = commandRunner['parseArgs'](args);

		expect(parseSpy).toHaveBeenCalledWith(args);
		expect(result).toEqual({ parsed: true });
	});

	it('should invoke command handle method with args', async () => {
		const parsedArgs: ParsedArguments = { args: 'arg1' };
		const handleSpy = vi.spyOn(command, 'handle').mockResolvedValue(0);

		const result = await commandRunner['handle'](parsedArgs);

		expect(handleSpy).toHaveBeenCalledWith(parsedArgs);
		expect(result).toBe(0);
	});

	it('should log errors and return 1', async () => {
		class MockCommandWithError extends MockCommand {
			override async handle() {
				throw new Error('Test error');
			}
		}

		await new CommandRunner(new MockCommandWithError()).invoke([]);

		mockConsole.expectStderrContains('Error: Test error\n');
		expect(mockExit).toHaveBeenCalledWith(1);
	});

	it('should exit returning result from handle method', async () => {
		const args: string[] = [];
		const handleSpy = vi.spyOn(command, 'handle').mockResolvedValue(42);

		await commandRunner.invoke(args);

		expect(handleSpy).toHaveBeenCalledWith({});
		expect(mockExit).toHaveBeenCalledWith(42);
	});

	it('should exit 0 if the command handle returns void', async () => {
		const args: string[] = [];
		const handleSpy = vi.spyOn(command, 'handle').mockResolvedValue(undefined);

		await commandRunner.invoke(args);

		expect(handleSpy).toHaveBeenCalledWith({});
		expect(mockExit).toHaveBeenCalledWith(0);
	});

	it('should show help if argument error occurs', async () => {
		const args = ['--invalid-arg'];
		const showHelpSpy = vi.spyOn(command, 'help').mockImplementation(() => {});

		await commandRunner.invoke(args);

		expect(showHelpSpy).toHaveBeenCalled();
		mockConsole.expectStderr('Error: Invalid option key: --invalid-arg\n');
		expect(mockExit).toHaveBeenCalledWith(1);
	});

	it('can run standalone for single-command apps', async () => {
		const handleSpy = vi.spyOn(command, 'handle').mockResolvedValue(0);

		vi.spyOn(commandRunner, 'parseArgs').mockReturnValue({});
		commandRunner.run();

		await vi.waitFor(() => expect(mockExit).toHaveBeenCalledWith(0));

		expect(handleSpy).toHaveBeenCalled();
	});
});
