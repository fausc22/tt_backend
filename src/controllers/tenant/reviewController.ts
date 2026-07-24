import type{Request,Response,NextFunction}from'express';import{z}from'zod';import*as repo from '../../repositories/tenant/resenaRepository';
export async function list(_q:Request,r:Response,n:NextFunction){try{r.json({success:true,data:await repo.listAll()})}catch(e){n(e)}}
export async function moderate(q:Request,r:Response,n:NextFunction){try{const b=z.object({estado:z.enum(['PUBLICADA','RECHAZADA']),respuesta:z.string().trim().max(1500).nullable().optional()}).parse(q.body);await repo.moderate(Number(q.params.id),b.estado,b.respuesta);r.json({success:true})}catch(e){n(e)}}

