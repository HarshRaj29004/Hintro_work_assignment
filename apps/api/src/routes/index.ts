import { Router } from 'express';
import auth from './auth';
import boards from './boards';
import lists from './lists';
import tasks from './tasks';
import activity from './activity';

const router = Router();

router.use('/auth', auth);
router.use('/boards', boards);
router.use('/lists', lists);
router.use('/tasks', tasks);
router.use('/activity', activity);

export default router;
