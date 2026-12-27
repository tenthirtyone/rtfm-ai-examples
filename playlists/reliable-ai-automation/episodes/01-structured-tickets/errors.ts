export class RequestFailure extends Error {
 status:number;
 constructor(status:number,message=`Injected local HTTP ${status}`){super(message);this.status=status;}
}
