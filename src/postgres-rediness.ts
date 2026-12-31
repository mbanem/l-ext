import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function findPsqlBinary(): string | null {
	const isWin = process.platform === 'win32';
	const binName = isWin ? 'psql.exe' : 'psql';

	// Common install locations when Postgres isn't added to system PATH
	const candidatePaths: string[] = [];

	if (isWin) {
		const programFiles = process.env['ProgramFiles'] || 'C:\\Program Files';
		for (const ver of ['18', '17', '16', '15', '14']) {
			candidatePaths.push(path.join(programFiles, 'PostgreSQL', ver, 'bin', binName));
		}
	} else if (process.platform === 'darwin') {
		// Postgres.app & Homebrew (Apple Silicon + Intel)
		candidatePaths.push(
			'/Applications/Postgres.app/Contents/Versions/latest/bin/psql',
			'/opt/homebrew/opt/libpq/bin/psql',
			'/opt/homebrew/bin/psql',
			'/usr/local/bin/psql'
		);
		for (const ver of ['18', '17', '16', '15', '14']) {
			candidatePaths.push(`/opt/homebrew/opt/postgresql@${ver}/bin/psql`);
			candidatePaths.push(`/usr/local/opt/postgresql@${ver}/bin/psql`);
		}
	} else {
		// Linux / WSL
		candidatePaths.push('/usr/bin/psql', '/usr/local/bin/psql');
	}

	for (const candidate of candidatePaths) {
		if (existsSync(candidate)) {
			return candidate;
		}
	}
	return null;
}

function isPortOpen(host: string, port: number, timeoutMs = 1500): Promise<boolean> {
	return new Promise((resolve) => {
		const socket = new net.Socket();
		socket.setTimeout(timeoutMs);

		socket.once('connect', () => {
			socket.destroy();
			resolve(true);
		});
		socket.once('timeout', () => {
			socket.destroy();
			resolve(false);
		});
		socket.once('error', () => {
			socket.destroy();
			resolve(false);
		});

		socket.connect(port, host);
	});
}

export async function checkPostgresStatus(host = 'localhost', port = 5432) {
	let psqlPath: string | null = 'psql';
	let version: string | undefined;

	// 1. Try PATH first, then fallback OS directories
	try {
		const { stdout } = await execFileAsync('psql', ['--version']);
		version = stdout.trim();
	} catch {
		psqlPath = findPsqlBinary();
		if (psqlPath) {
			try {
				const { stdout } = await execFileAsync(psqlPath, ['--version']);
				version = stdout.trim();
			} catch {
				psqlPath = null;
			}
		}
	}

	// 2. OS-agnostic TCP check (works for local, Docker, or remote Postgres)
	const serverReachable = await isPortOpen(host, port);

	return {
		cliInstalled: Boolean(psqlPath),
		psqlPath,
		version,
		serverReachable,
		platform: os.platform(), // 'win32' | 'darwin' | 'linux'
	};
}
