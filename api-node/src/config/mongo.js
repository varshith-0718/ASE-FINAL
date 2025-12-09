import mongoose from 'mongoose';

export async function connectMongo(uri) {

    console.log('[mongo] connecting to', uri);
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri);
    console.log('[mongo] connected');
}
