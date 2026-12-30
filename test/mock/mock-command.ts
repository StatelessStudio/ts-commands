import { ParsedArguments } from '../../src/argument-parser';
import { Command } from '../../src/command';

export class MockCommand extends Command {
	override key = 'mock';
	override description = 'Mock command';
	override alias = 'm';

	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	override async handle(args: ParsedArguments): Promise<void> {
		// Mock implementation
	}
}
