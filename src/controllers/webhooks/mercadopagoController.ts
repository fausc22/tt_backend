import { Request, Response, NextFunction } from 'express';
import * as mpService from '../../services/mercadoPagoTenantService';
import { processWebhook as processMembershipWebhook } from '../../services/membresiaPlanService';
import { verifyMpWebhookSignature } from '../../utils/mpWebhookSignature';
import { AppError } from '../../utils/errors';

export async function handleWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const type=String(req.body?.type??req.query.topic??'');
    if(type.includes('subscription')||type.includes('preapproval')){
      const id=String(req.body?.data?.id??req.query.id??'');const tenant=typeof req.query.tenant==='string'?req.query.tenant:'';
      if(!id||!tenant)throw new AppError(400,'INVALID_SUBSCRIPTION_WEBHOOK','Webhook de suscripción sin id/tenant');
      if(!verifyMpWebhookSignature({xSignature:req.headers['x-signature'] as string|undefined,xRequestId:req.headers['x-request-id'] as string|undefined,dataId:id,secret:process.env.MP_WEBHOOK_SECRET}))throw new AppError(401,'INVALID_SIGNATURE','Firma inválida');
      await processMembershipWebhook(tenant,id);res.status(200).json({success:true});return;
    }
    await mpService.processWebhookNotification({
      type: req.body?.type,
      data: req.body?.data,
      queryTopic: typeof req.query.topic === 'string' ? req.query.topic : undefined,
      queryId: typeof req.query.id === 'string' ? req.query.id : undefined,
      queryTenant: typeof req.query.tenant === 'string' ? req.query.tenant : undefined,
      xSignature: req.headers['x-signature'] as string | undefined,
      xRequestId: req.headers['x-request-id'] as string | undefined,
    });
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
}
