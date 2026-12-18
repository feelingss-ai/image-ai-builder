import { Knex } from 'knex'

// Invite collaborators to a dataset (project) with an explicit accept/decline
// step, plus per-member roles.
//
// project_member.role is nullable on purpose: rows created before this change
// have no role and are treated as 'editor' by the server, so existing members
// keep their current permissions. 'owner' is not stored here - it is derived
// from project.creator_id.
//
// project_invite.status is 'pending' | 'accepted' | 'declined'.
// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasColumn('project_member', 'role'))) {
    await knex.raw('alter table `project_member` add column `role` text null')
  }

  if (!(await knex.schema.hasTable('project_invite'))) {
    await knex.schema.createTable('project_invite', table => {
      table.increments('id')
      table.integer('project_id').unsigned().notNullable().references('project.id')
      table.integer('inviter_id').unsigned().notNullable().references('user.id')
      table.integer('invitee_id').unsigned().notNullable().references('user.id')
      table.text('role').notNullable()
      table.text('status').notNullable()
      table.text('message').nullable()
      table.integer('respond_time').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('project_invite')
  await knex.raw('alter table `project_member` drop column `role`')
}
