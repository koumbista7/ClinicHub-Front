import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { Role } from '../models/role.enums';


@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink
  ],
  templateUrl: './register.html',
  styleUrls: ['./register.css']
})
export class Register {

  form;

  error: string | null = null;
  success: string | null = null;


  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router
  ) {

    this.form = this.fb.group({

      nom: [
        '',
        Validators.required
      ],

      prenom: [
        '',
        Validators.required
      ],

      email: [
        '',
        [
          Validators.required,
          Validators.email
        ]
      ],

      role: [
        '',
        Validators.required
      ]

    });

  }



  submitRegister() {

    this.error = null;
    this.success = null;


    if(this.form.invalid){
      return;
    }


    const data = {

      nom: this.form.value.nom!,

      prenom: this.form.value.prenom!,

      email: this.form.value.email!,

      role: this.form.value.role as Role

    };


    this.auth.register(data).subscribe({

      next: () => {

        this.success =
        "Compte créé. Vérifiez votre email pour activer votre compte.";


        setTimeout(()=>{

          this.router.navigate(['/login']);

        },3000);


      },


      error:(err)=>{

        this.error =
        err.error?.message ??
        "Erreur lors de l'inscription.";

      }

    });

  }

}