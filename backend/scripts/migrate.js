import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from '../db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DROP_ALL = `
    DROP TABLE IF EXISTS ai_insights CASCADE;
    DROP TABLE IF EXISTS budgets CASCADE;
    DROP TABLE IF EXISTS transactions CASCADE;
    DROP TABLE IF EXISTS categories CASCADE;
    DROP TABLE IF EXISTS users CASCADE;
`;

const runMigrations = async () => {
    const shouldRest = process.argv.includes('--reset');
    const schemaPath = path.join(__dirname ,'..' , 'sql',  'schema.sql' , );

    try{
        if(shouldRest){
            console.log('Dropping existing tables...');
            await pool.query(DROP_ALL);
        }

        console.log(`Reading schema from ${schemaPath}...`);
        const schema = await fs.readFile(schemaPath , 'utf-8');

        console.log('Running migarations...');
        await pool.query(schema);

        console.log('Migrations completed successfully!');

    }catch(error){
        console.error('Error running migrations:', error);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
};

runMigrations();

