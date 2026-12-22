import { Component, OnInit } from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  ReactiveFormsModule,
  FormBuilder,
  Validators
} from '@angular/forms';

import {
  ActivatedRoute,
  Router
} from '@angular/router';

import { AuthService } from '../services/auth.service';

import { AlertService } from '../services/alert.service';



@Component({

  selector:'app-reset-password',

  standalone:true,

  imports:[
    CommonModule,
    ReactiveFormsModule
  ],

  templateUrl:'./reset-password.html',

  styleUrls:[
    './reset-password.css'
  ]

})


export class ResetPassword implements OnInit {



form:any;


email:string='';


token:string='';



constructor(

private fb:FormBuilder,

private route:ActivatedRoute,

private auth:AuthService,

private router:Router,

private alertService:AlertService

){



this.form=this.fb.group({


password:[

'',

[
Validators.required,
Validators.minLength(6)

]

],



confirm:[

'',

Validators.required

]


});


}





ngOnInit(){


this.route.queryParams.subscribe(params=>{


this.email =
params['email'];


this.token =
params['token'];



console.log(
"Email :",
this.email
);



console.log(
"Token :",
this.token
);



});


}







submit(){


if(this.form.invalid){

return;

}



const password =
this.form.value.password;



const confirm =
this.form.value.confirm;



if(password !== confirm){


this.alertService.error(
"Les mots de passe ne correspondent pas."
);


return;


}





const data: any = {
  // include multiple common keys so backend accepts one of them
  resetToken: this.token,
  token: this.token,
  newMotdepasse: password,
  newPassword: password,
  password: password,
};

if (this.email) {
  data.email = this.email;
}



console.log(
"Données envoyées :",
data
);




this.auth.resetPassword(data)

.subscribe({


next:(res:any)=>{


this.alertService.success(
"Mot de passe modifié avec succès."
);



this.router.navigate([
'/login'
]);


},



error:(err:any)=>{


console.log(err);



this.alertService.error(

err?.error?.message ||

"Erreur lors du changement du mot de passe."

);


}


});



}



}