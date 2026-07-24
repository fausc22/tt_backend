import type {Request,Response,NextFunction} from 'express';
import * as repo from '../../repositories/tenant/landingRepository';
import {landingSectionSchema,locationSchema} from '../../validations/tenant/landing';
import { AppError } from '../../utils/errors';
export async function list(_q:Request,r:Response,n:NextFunction){try{r.json({success:true,data:{sections:await repo.list(),locations:await repo.listLocations()}})}catch(e){n(e)}}
export async function saveSection(q:Request,r:Response,n:NextFunction){try{const b=landingSectionSchema.parse(q.body);if(b.contenido===undefined&&!await repo.findByClave(b.clave)){throw new AppError(400,'CONTENT_REQUIRED','El contenido es obligatorio al crear una sección')}const id=await repo.upsert({clave:b.clave,tipo:b.tipo,titulo:b.titulo??null,variante:b.variante,contenido_json:b.contenido,activa:b.activa?1:0,orden:b.orden});r.json({success:true,data:{id}})}catch(e){n(e)}}
export async function deleteSection(q:Request,r:Response,n:NextFunction){try{await repo.remove(Number(q.params.id));r.status(204).end()}catch(e){n(e)}}
export async function saveLocation(q:Request,r:Response,n:NextFunction){try{const id=await repo.upsertLocation(locationSchema.parse(q.body));r.json({success:true,data:{id}})}catch(e){n(e)}}
export async function deleteLocation(q:Request,r:Response,n:NextFunction){try{await repo.removeLocation(Number(q.params.id));r.status(204).end()}catch(e){n(e)}}

