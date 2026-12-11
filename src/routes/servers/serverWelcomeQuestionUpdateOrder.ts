import { Request, Response, Router } from 'express';
import { body } from 'express-validator';
import { customExpressValidatorResult, generateError } from '../../common/errorHandler';
import { ROLE_PERMISSIONS } from '../../common/Bitwise';
import { authenticate } from '../../middleware/authenticate';
import { memberHasRolePermissionMiddleware } from '../../middleware/memberHasRolePermission';
import { rateLimit } from '../../middleware/rateLimit';
import { serverMemberVerification } from '../../middleware/serverMemberVerification';
import { updateServerWelcomeQuestionOrder } from '../../services/Server';

export function serverWelcomeQuestionUpdateOrder(Router: Router) {
  Router.post(
    '/servers/:serverId/welcome/questions/order',
    authenticate(),
    serverMemberVerification(),
    memberHasRolePermissionMiddleware(ROLE_PERMISSIONS.ADMIN),
    body('questions').isArray().withMessage('Questions must be an array.'),
    body('questions.*.id').isString().withMessage('Question id must be a string.').notEmpty().withMessage('Question id is required.'),
    body('questions.*.order').toInt().isInt({ min: 1, max: 10 }).withMessage('Order must be a number between 1 and 10.'),
    rateLimit({
      name: 'server_welcome_question_update_order',
      restrictMS: 10000,
      requests: 50,
    }),
    route
  );
}

type QuestionOrderInput = {
  id: string;
  order: number;
};

interface Body {
  questions: QuestionOrderInput[];
}

async function route(req: Request, res: Response) {
  const bodyErrors = customExpressValidatorResult(req);
  if (bodyErrors) {
    return res.status(400).json(bodyErrors);
  }

  const questions = (req.body as Body).questions;
  if (!Array.isArray(questions)) {
    return res.status(400).json(generateError('Questions must be an array.'));
  }

  const [updated, error] = await updateServerWelcomeQuestionOrder({
    serverId: req.serverCache.id,
    questions: questions.map((question) => ({
      id: question.id,
      order: question.order,
    })),
  });
  if (error) {
    return res.status(400).json(error);
  }
  res.json(updated);
}
