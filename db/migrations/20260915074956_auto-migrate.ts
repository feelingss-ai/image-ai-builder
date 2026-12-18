import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('image_embedding'))) {
    await knex.schema.createTable('image_embedding', table => {
      table.increments('id')
      table.integer('image_id').unsigned().notNullable().references('image.id')
      table.integer('project_id').unsigned().notNullable().references('project.id')
      table.binary('vector').notNullable()
      table.text('model_version').notNullable()
      table.integer('created_at').notNullable()
    })
  } else {
    let uniqueIndexes = await knex.raw(
      "select name from sqlite_master where type = 'index' and tbl_name = 'image_embedding' and name = 'image_embedding_image_id_unique'",
    )
    if (uniqueIndexes.length > 0) {
      await knex.schema.alterTable('image_embedding', table => {
        table.dropUnique(['image_id'])
      })
    }
    let modelVersionColumns = await knex.raw(
      "select type from pragma_table_info('image_embedding') where name = 'model_version'",
    )
    if (
      modelVersionColumns.length > 0 &&
      modelVersionColumns[0].type.toLowerCase() !== 'text'
    ) {
      // alter type for `image_embedding`.`model_version`
      await knex.raw('create temp table `image_embedding_temp` as select * from `image_embedding`')
      await knex.raw('delete from `image_embedding`')
      await knex.raw('alter table `image_embedding` drop column `model_version`')
      await knex.raw('alter table `image_embedding` add column `model_version` text not null')
      await knex.raw('insert into `image_embedding` select * from `image_embedding_temp`')
      await knex.raw('drop table `image_embedding_temp`')
    }
  }

  if (!(await knex.schema.hasTable('embedding_weight'))) {
    await knex.schema.createTable('embedding_weight', table => {
      table.increments('id')
      table.integer('project_id').unsigned().notNullable().references('project.id')
      table.integer('label_id').unsigned().nullable().references('label.id')
      table.binary('vector').notNullable()
      table.text('source').notNullable()
      table.integer('trained_at').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('embedding_weight')
  // alter type for `image_embedding`.`model_version`
  {
    await knex.raw('create temp table `image_embedding_temp` as select * from `image_embedding`')
    await knex.raw('delete from `image_embedding`')
    await knex.raw('alter table `image_embedding` drop column `model_version`')
    await knex.raw('alter table `image_embedding` add column `model_version` varchar(255) not null')
    await knex.raw('insert into `image_embedding` select * from `image_embedding_temp`')
    await knex.raw('drop table `image_embedding_temp`')
  }
  await knex.schema.alterTable('image_embedding', table => {
    table.unique(['image_id'])
  })
}
