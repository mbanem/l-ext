<div class="about-guide">
	<section>
		<h4>Overview</h4>
		<p>
			This step configures your PostgreSQL connection parameters and prepares your project for Prisma ORM
			initialization.
		</p>
	</section>

	<section>
		<h4>Steps to Complete</h4>
		<ol>
			<li>
				<strong>Enter Database Parameters:</strong> Expand <em>Parameters for Creating Database</em> and fill in your host,
				port, database name, user, and password.
			</li>
			<li>
				<strong>Verify Connection:</strong> Click <em>Verify Params with Postgres</em> to test your credentials and check
				for existing database objects.
			</li>
			<li>
				<strong>Resolve Conflicts (if prompted):</strong> If existing tables or schemas conflict with a clean setup, use the
				option to drop existing database objects before proceeding.
			</li>
			<li>
				<strong>Initialize Prisma:</strong> Once parameters are validated, start the installation to generate your
				<code>prisma/schema.prisma</code> and environment configuration.
			</li>
		</ol>
	</section>

	<section class="note">
		<strong>Note:</strong> Navigation and help controls are temporarily disabled while database initialization is running.
	</section>
</div>

<style lang="scss">
	.about-guide {
		@include border-big();
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
		font-size: 15px;
		line-height: 1.7;
		color: var(--candidate-color, var(--cr-text));

		section {
			h4 {
				margin: 0 0 0.35rem 0;
				font-size: 14px;
				font-weight: 600;
				color: var(--green-type, var(--cr-text));
			}

			p {
				margin: 0;
			}

			ol {
				margin: 0;
				padding-left: 1.25rem;
				display: flex;
				flex-direction: column;
				gap: 0.4rem;
			}
		}

		code {
			padding: 1px 5px;
			border-radius: 4px;
			font-size: 12px;
			background-color: rgba(128, 128, 128, 0.2);
		}

		.note {
			padding: 0.5rem 0.75rem;
			border-left: 3px solid var(--green-type, gray);
			background-color: rgba(128, 128, 128, 0.12);
			border-radius: 0 4px 4px 0;
			font-size: 12.5px;
		}
	}
</style>
