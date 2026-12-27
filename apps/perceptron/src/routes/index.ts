import { Router } from 'express';
import evalRouter from './eval.route.js';
import genieRouter from './genie.route.js';
import voiceRouter from './voice.route.js';

const rootRouter: Router = Router();
rootRouter.use('/eval', evalRouter);
rootRouter.use('/genie', genieRouter);
rootRouter.use('/voice', voiceRouter);

export default rootRouter;
